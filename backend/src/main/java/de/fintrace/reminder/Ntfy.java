package de.fintrace.reminder;

import com.fasterxml.jackson.annotation.JsonInclude;
import tools.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/** Schickt Nachrichten an einen ntfy-Server. Ohne Adresse ist der Versand aus. */
@ApplicationScoped
public class Ntfy {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Message(String topic, String title, String message, String email) {
    }

    private static final Duration TIMEOUT = Duration.ofSeconds(10);

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
    private final ObjectMapper json;
    private final Optional<String> url;
    private final String topic;
    private final Optional<String> token;
    private final Optional<String> email;

    Ntfy(ObjectMapper json,
            @ConfigProperty(name = "fintrace.ntfy.url") Optional<String> url,
            @ConfigProperty(name = "fintrace.ntfy.topic") String topic,
            @ConfigProperty(name = "fintrace.ntfy.token") Optional<String> token,
            @ConfigProperty(name = "fintrace.ntfy.email") Optional<String> email) {
        this.json = json;
        this.url = url;
        this.topic = topic;
        this.token = token;
        this.email = email;
    }

    public boolean enabled() {
        return url.isPresent();
    }

    /** Als JSON, weil Umlaute in HTTP-Headern nicht sicher ankommen. */
    public void send(String title, String message) throws IOException, InterruptedException {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(url.orElseThrow()))
                .timeout(TIMEOUT)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(
                        json.writeValueAsString(new Message(topic, title, message, email.orElse(null)))));
        token.ifPresent(t -> request.header("Authorization", "Bearer " + t));
        HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IOException("ntfy antwortet mit " + response.statusCode() + ": " + response.body());
        }
    }
}
