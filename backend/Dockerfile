# ---- build ----
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
COPY mvnw .
COPY .mvn .mvn
COPY pom.xml .
RUN ./mvnw -B --no-transfer-progress dependency:go-offline
COPY src src
RUN ./mvnw -B --no-transfer-progress package -DskipTests

# ---- run ----
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 1001 fintrace
COPY --from=build --chown=fintrace /app/target/quarkus-app/lib/ lib/
COPY --from=build --chown=fintrace /app/target/quarkus-app/*.jar ./
COPY --from=build --chown=fintrace /app/target/quarkus-app/app/ app/
COPY --from=build --chown=fintrace /app/target/quarkus-app/quarkus/ quarkus/
USER fintrace
EXPOSE 8080
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -Djava.util.logging.manager=org.jboss.logmanager.LogManager"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar quarkus-run.jar"]
