package de.fintrace.common;

/** Fachlicher Fehler mit HTTP-Status, wird als {@link ApiError} ausgeliefert. */
public class ApiException extends RuntimeException {

    private final int status;

    public ApiException(int status, String message) {
        super(message);
        this.status = status;
    }

    public static ApiException notFound(String what, long id) {
        return new ApiException(404, what + " " + id + " nicht gefunden");
    }

    public static ApiException badRequest(String message) {
        return new ApiException(400, message);
    }

    public static ApiException conflict(String message) {
        return new ApiException(409, message);
    }

    public int status() {
        return status;
    }
}
