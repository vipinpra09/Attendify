package com.attendify.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Resolves Neon's {@code DATABASE_URL} (from process environment or {@code .env.local}/{@code .env})
 * into Spring Boot {@code spring.datasource.*} properties when {@code DB_URL} / {@code SPRING_DATASOURCE_URL}
 * are not explicitly set.
 */
public class NeonDataSourceEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String PROPERTY_SOURCE_NAME = "neonDatabaseUrl";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        if (hasText(environment.getProperty("DB_URL")) || hasText(environment.getProperty("SPRING_DATASOURCE_URL"))) {
            return;
        }

        String databaseUrl = environment.getProperty("DATABASE_URL");
        if (!hasText(databaseUrl)) {
            databaseUrl = readDatabaseUrlFromDotEnv();
        }
        if (!hasText(databaseUrl)) {
            return;
        }

        Map<String, Object> props = parsePostgresUrl(databaseUrl.trim());
        if (!props.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource(PROPERTY_SOURCE_NAME, props));
        }
    }

    private static String readDatabaseUrlFromDotEnv() {
        List<Path> candidates = List.of(
                Path.of(".env.local"),
                Path.of(".env"),
                Path.of("..", ".env.local"),
                Path.of("..", ".env")
        );
        for (Path path : candidates) {
            if (!Files.isRegularFile(path)) {
                continue;
            }
            try {
                for (String rawLine : Files.readAllLines(path, StandardCharsets.UTF_8)) {
                    String line = rawLine.trim();
                    if (line.isEmpty() || line.startsWith("#")) {
                        continue;
                    }
                    if (line.startsWith("export ")) {
                        line = line.substring("export ".length()).trim();
                    }
                    int eq = line.indexOf('=');
                    if (eq <= 0) {
                        continue;
                    }
                    String key = line.substring(0, eq).trim();
                    if (!"DATABASE_URL".equals(key)) {
                        continue;
                    }
                    String value = stripQuotes(line.substring(eq + 1).trim());
                    if (hasText(value)) {
                        return value;
                    }
                }
            } catch (IOException ignored) {
                // Fall through to next candidate or default datasource properties
            }
        }
        return null;
    }

    private static Map<String, Object> parsePostgresUrl(String rawUrl) {
        String normalized = rawUrl.startsWith("jdbc:") ? rawUrl.substring("jdbc:".length()) : rawUrl;
        if (!normalized.startsWith("postgres://") && !normalized.startsWith("postgresql://")) {
            return Map.of();
        }

        URI uri = URI.create(normalized);
        String host = uri.getHost();
        if (!hasText(host)) {
            return Map.of();
        }

        StringBuilder jdbcUrl = new StringBuilder("jdbc:postgresql://").append(host);
        if (uri.getPort() > 0) {
            jdbcUrl.append(':').append(uri.getPort());
        }
        if (hasText(uri.getPath())) {
            jdbcUrl.append(uri.getPath());
        }

        String query = normalizeJdbcQuery(uri.getRawQuery());
        if (hasText(query)) {
            jdbcUrl.append('?').append(query);
        }

        Map<String, Object> props = new HashMap<>();
        props.put("spring.datasource.url", jdbcUrl.toString());

        String userInfo = uri.getRawUserInfo();
        if (hasText(userInfo)) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                props.put("spring.datasource.username", decode(userInfo.substring(0, colon)));
                props.put("spring.datasource.password", decode(userInfo.substring(colon + 1)));
            } else {
                props.put("spring.datasource.username", decode(userInfo));
            }
        }
        return props;
    }

    private static String normalizeJdbcQuery(String rawQuery) {
        if (!hasText(rawQuery)) {
            return "sslmode=require";
        }
        // pgjdbc uses camelCase channelBinding rather than libpq's channel_binding
        return rawQuery.replace("channel_binding=", "channelBinding=");
    }

    private static String stripQuotes(String value) {
        if (value.length() >= 2) {
            char first = value.charAt(0);
            char last = value.charAt(value.length() - 1);
            if ((first == '"' && last == '"') || (first == '\'' && last == '\'')) {
                return value.substring(1, value.length() - 1);
            }
        }
        return value;
    }

    private static String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
