package pl.brawldaily.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

final class ApiClient {
    private static final String PREFS = "brawldaily_session";
    private static final String COOKIE_KEY = "cookies_v1";
    private static final String LEGACY_COOKIE_KEY = "cookies";
    private static final String KEYSTORE_ALIAS = "brawldaily.auth.session.aes";
    private static final String CIPHER_TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_TAG_BITS = 128;
    private final SharedPreferences preferences;

    ApiClient(Context context) {
        preferences = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    JSONObject get(String path) throws IOException, JSONException { return request("GET", path, null); }
    JSONObject post(String path, JSONObject body) throws IOException, JSONException { return request("POST", path, body); }
    JSONObject patch(String path, JSONObject body) throws IOException, JSONException { return request("PATCH", path, body); }
    JSONObject delete(String path, JSONObject body) throws IOException, JSONException { return request("DELETE", path, body); }
    void clearSession() {
        preferences.edit().remove(COOKIE_KEY).remove(LEGACY_COOKIE_KEY).apply();
    }

    private SecretKey getOrCreateSessionKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        java.security.Key existing = keyStore.getKey(KEYSTORE_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                KEYSTORE_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .setUserAuthenticationRequired(false)
                .build();
        generator.init(spec);
        return generator.generateKey();
    }

    private String encryptCookies(String plainText) throws IOException {
        if (plainText == null || plainText.isEmpty()) return "";
        try {
            Cipher cipher = Cipher.getInstance(CIPHER_TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSessionKey());
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            String iv = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP);
            String payload = Base64.encodeToString(encrypted, Base64.NO_WRAP);
            return "v1:" + iv + ":" + payload;
        } catch (Exception error) {
            throw new IOException("Nie udało się bezpiecznie zapisać sesji BrawlDaily.", error);
        }
    }

    private String decryptCookies(String encryptedValue) throws IOException {
        if (encryptedValue == null || encryptedValue.isEmpty()) return "";
        try {
            String[] parts = encryptedValue.split(":", 3);
            if (parts.length != 3 || !"v1".equals(parts[0])) throw new IOException("Nieznany format zaszyfrowanej sesji.");
            byte[] iv = Base64.decode(parts[1], Base64.NO_WRAP);
            byte[] encrypted = Base64.decode(parts[2], Base64.NO_WRAP);
            Cipher cipher = Cipher.getInstance(CIPHER_TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateSessionKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception error) {
            throw new IOException("Nie można odczytać bezpiecznej sesji. Zaloguj się ponownie.", error);
        }
    }

    private String readCookies() throws IOException {
        String encryptedValue = preferences.getString(COOKIE_KEY, "");
        if (!encryptedValue.isEmpty()) {
            try {
                return decryptCookies(encryptedValue);
            } catch (IOException error) {
                clearSession();
                throw error;
            }
        }

        // One-time migration from the earlier plaintext cookie preference.
        String legacy = preferences.getString(LEGACY_COOKIE_KEY, "");
        if (legacy.isEmpty()) return "";
        storeCookies(legacy);
        preferences.edit().remove(LEGACY_COOKIE_KEY).apply();
        return legacy;
    }

    private void storeCookies(String plainText) throws IOException {
        if (plainText == null || plainText.isEmpty()) {
            preferences.edit().remove(COOKIE_KEY).remove(LEGACY_COOKIE_KEY).apply();
            return;
        }
        preferences.edit()
                .putString(COOKIE_KEY, encryptCookies(plainText))
                .remove(LEGACY_COOKIE_KEY)
                .apply();
    }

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
        String cookies = readCookies();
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

    private void saveResponseCookies(HttpURLConnection connection) throws IOException {
        Map<String, String> values = parseCookies(readCookies());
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
        storeCookies(header.toString());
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
