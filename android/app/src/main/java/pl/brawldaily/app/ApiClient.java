package pl.brawldaily.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

final class ApiClient {
    private static final String PREFS = "brawldaily_session";
    private static final String COOKIE_KEY = "cookies";
    private final SharedPreferences preferences;

    ApiClient(Context context) {
        preferences = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    JSONObject get(String path) throws IOException, JSONException { return request("GET", path, null); }
    JSONObject post(String path, JSONObject body) throws IOException, JSONException { return request("POST", path, body); }
    JSONObject patch(String path, JSONObject body) throws IOException, JSONException { return request("PATCH", path, body); }
    JSONObject delete(String path, JSONObject body) throws IOException, JSONException { return request("DELETE", path, body); }
    void clearSession() { preferences.edit().remove(COOKIE_KEY).apply(); }

    private JSONObject request(String method, String path, JSONObject payload) throws IOException, JSONException {
        String base = BuildConfig.API_BASE_URL.replaceAll("/+$", "");
        URL url = new URL(base + (path.startsWith("/") ? path : "/" + path));
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(20000);
        connection.setUseCaches(false);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("Origin", base);
        connection.setRequestProperty("Referer", base + "/");
        connection.setRequestProperty("X-Requested-With", "BrawlDaily-Android");
        String cookies = preferences.getString(COOKIE_KEY, "");
        if (!cookies.isEmpty()) connection.setRequestProperty("Cookie", cookies);

        if (payload != null) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream output = connection.getOutputStream()) { output.write(bytes); }
        }

        int status = connection.getResponseCode();
        saveResponseCookies(connection);
        InputStream input = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
        String responseText = input == null ? "{}" : readAll(input);
        connection.disconnect();

        JSONObject response;
        try {
            response = responseText.trim().isEmpty() ? new JSONObject() : new JSONObject(responseText);
        } catch (JSONException parseError) {
            response = new JSONObject();
            response.put("rawResponse", responseText.length() > 2000 ? responseText.substring(0, 2000) : responseText);
        }
        if (status < 200 || status >= 300) {
            String message = response.optString("message", response.optString("error", "Błąd serwera HTTP " + status));
            throw new ApiException(status, message, response);
        }
        return response;
    }

    private void saveResponseCookies(HttpURLConnection connection) {
        Map<String, String> values = parseCookies(preferences.getString(COOKIE_KEY, ""));
        for (Map.Entry<String, List<String>> entry : connection.getHeaderFields().entrySet()) {
            if (entry.getKey() == null || !"set-cookie".equalsIgnoreCase(entry.getKey()) || entry.getValue() == null) continue;
            for (String line : entry.getValue()) {
                if (line == null || line.isEmpty()) continue;
                String first = line.split(";", 2)[0].trim();
                int separator = first.indexOf('=');
                if (separator <= 0) continue;
                String name = first.substring(0, separator).trim();
                String value = first.substring(separator + 1).trim();
                if (line.toLowerCase().contains("max-age=0") || value.isEmpty()) values.remove(name);
                else values.put(name, value);
            }
        }
        StringBuilder header = new StringBuilder();
        for (Map.Entry<String, String> entry : values.entrySet()) {
            if (header.length() > 0) header.append("; ");
            header.append(entry.getKey()).append('=').append(entry.getValue());
        }
        preferences.edit().putString(COOKIE_KEY, header.toString()).apply();
    }

    private Map<String, String> parseCookies(String header) {
        Map<String, String> result = new LinkedHashMap<>();
        if (header == null || header.trim().isEmpty()) return result;
        for (String part : header.split(";")) {
            int separator = part.indexOf('=');
            if (separator > 0) result.put(part.substring(0, separator).trim(), part.substring(separator + 1).trim());
        }
        return result;
    }

    private String readAll(InputStream input) throws IOException {
        try (InputStream stream = input; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = stream.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toString(StandardCharsets.UTF_8.name());
        }
    }

    static final class ApiException extends IOException {
        final int status;
        final JSONObject response;
        ApiException(int status, String message, JSONObject response) {
            super(message);
            this.status = status;
            this.response = response;
        }
    }
}
