# Stage 1: Build JAR with Maven & Java 21
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

# Stage 2: Lightweight Java 21 runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/collegedocs-backend-1.0.0.jar app.jar
ENV PORT=4000
EXPOSE 4000
ENTRYPOINT ["java", "-Djava.awt.headless=true", "-Xmx384m", "-jar", "app.jar"]
