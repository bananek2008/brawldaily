package pl.brawldaily.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.CountDownTimer;
import android.util.Base64;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int BG = Color.rgb(11, 8, 19);
    private static final int SURFACE = Color.rgb(24, 19, 34);
    private static final int SURFACE_ALT = Color.rgb(34, 27, 46);
    private static final int ACCENT = Color.rgb(255, 200, 61);
    private static final int WHITE = Color.rgb(249, 246, 255);
    private static final int MUTED = Color.rgb(174, 166, 190);

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private ApiClient api;
    private LinearLayout root;
    private LinearLayout pageContent;
    private TextView statusLine;
    private String activeSection = "home";
    private JSONObject currentMe = new JSONObject();
    private boolean requestInProgress = false;
    private boolean screenLockActive = false;
    private JSONObject adminSeasonsCache = new JSONObject();
    private String selectedAdminSeasonId = "";
    private JSONObject nativeEditorElements = new JSONObject();
    private String selectedNativeEditorPath = "/native-home";
    private String nativeEditorSavedJson = "{}";
    private boolean nativeEditorSaveInFlight = false;
    private boolean allowEditorNavigationOnce = false;
    private String selectedNativeElementId = null;
    private FrameLayout nativeEditorCanvas;
    private View nativeVerticalCenterGuide;
    private View nativeHorizontalCenterGuide;
    private JSONObject nativeHomeElements = new JSONObject();
    private final Map<String, View> nativeHomeElementViews = new HashMap<>();
    private final Map<String, CountDownTimer> nativeCountdownTimers = new HashMap<>();
    private String pendingScreenLockImageDataUri = null;
    private String pendingRewardItemId = null;
    private String pendingRewardEmoji = "🎁";
    private String pendingRewardLabel = "";
    private String pendingSiteAssetKey = null;
    private String pendingSeasonAssetName = null;
    private String pendingExportJson = null;
    private String pendingBrawlerAssetKey = null;
    private String pendingBrawlerEmoji = "";
    private String pendingBrawlerLabel = "";
    private CheckBox screenLockEnabledCheck;
    private EditText screenLockHeadingInput;
    private EditText screenLockMessageInput;
    private EditText screenLockEndsAtInput;
    private ImageView screenLockImagePreview;
    private static final int PICK_NATIVE_IMAGE = 4107;
    private static final int PICK_SCREEN_LOCK_IMAGE = 4108;
    private static final int PICK_REWARD_IMAGE = 4110;
    private static final int PICK_SITE_ASSET_IMAGE = 4111;
    private static final int PICK_SEASON_ASSET_IMAGE = 4112;
    private static final int SAVE_DATA_EXPORT = 4113;
    private static final int PICK_BRAWLER_ASSET_IMAGE = 4114;

    private static final class Module {
        final String id, title, route;
        Module(String id, String title, String route) {
            this.id = id;
            this.title = title;
            this.route = route;
        }
    }

    private final Module[] modules = new Module[] {
        new Module("tester-tools", "Narzędzia testera", "/api/tester/tools"),
        new Module("connect", "Konto Brawl Stars", "/api/connect"),
        new Module("data-export", "Eksport danych konta", "/api/export"),
        new Module("missions", "Misje", "/api/missions/progress"),
        new Module("achievements", "Osiągnięcia", "/api/achievements"),
        new Module("rewards", "Dropy i Boxy", "/api/rewards"),
        new Module("wallet", "BrawlCoins", "/api/wallet"),
        new Module("market", "Market", "/api/market"),
        new Module("seasons", "Karnet sezonowy", "/api/seasons"),
        new Module("inventory", "Ekwipunek", "/api/inventory"),
        new Module("rankings", "Rankingi", "/api/rankings"),
        new Module("friends", "Znajomi", "/api/friends"),
        new Module("profile", "Profil", "/api/profile"),
        new Module("favorites", "Ulubione", "/api/favorites"),
        new Module("analytics", "Statystyki", "/api/analytics"),
        new Module("reports", "Zgłoszenia", "/api/reports"),
        new Module("admin", "Panel administratora", "/api/admin"),
        new Module("admin-testers", "Konta testerów", "/api/admin/testers"),
        new Module("admin-screen-lock", "Blokada ekranu", "/api/admin/screen-lock"),
        new Module("admin-seasons", "Zarządzanie sezonami", "/api/admin/seasons"),
        new Module("admin-market", "Zarządzanie Marketem", "/api/admin/market"),
        new Module("admin-rewards", "Konfiguracja nagród", "/api/admin/rewards"),
        new Module("admin-season-content", "Zadania i kosmetyki sezonowe", "/api/admin/seasons/features"),
        new Module("admin-navigation", "Edytor nawigacji", "/api/nav-config"),
        new Module("admin-reward-assets", "Grafiki nagród", "/api/admin/reward-assets"),
        new Module("admin-site-assets", "Grafiki aplikacji", "/api/site-assets"),
        new Module("admin-brawlers", "Grafiki Brawlerów", "/api/admin/brawlers")
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        api = new ApiClient(this);
        Window window = getWindow();
        window.setStatusBarColor(BG);
        window.setNavigationBarColor(BG);
        window.getDecorView().setSystemUiVisibility(0);
        showLoading("Sprawdzanie sesji…");
        io.execute(() -> {
            try {
                JSONObject me = api.get("/api/me");
                runOnUiThread(() -> {
                    if (me.optBoolean("authenticated")) {
                        currentMe = me;
                        continueAfterAuthentication();
                    } else showLogin(null);
                });
            } catch (Exception error) {
                runOnUiThread(() -> showLogin("Nie udało się połączyć. Sprawdź internet i spróbuj ponownie."));
            }
        });
    }

    private void continueAfterAuthentication() {
        if (currentMe.optBoolean("mustChangePassword")) {
            showForcedPasswordChange(null);
            return;
        }
        checkTesterScreenLock();
    }

    private void showForcedPasswordChange(String errorMessage) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout content = vertical();
        content.setGravity(Gravity.CENTER_VERTICAL);
        TextView mark = text("🔐", 54, ACCENT, true);
        mark.setGravity(Gravity.CENTER);
        content.addView(mark);
        TextView title = text("Zmień hasło testera", 25, WHITE, true);
        title.setGravity(Gravity.CENTER);
        content.addView(title);
        TextView description = text("To konto ma tymczasowe hasło. Zanim przejdziesz dalej, ustaw własne, bezpieczne hasło.", 13, MUTED, false);
        description.setGravity(Gravity.CENTER);
        description.setPadding(dp(6), dp(10), dp(6), dp(20));
        content.addView(description);

        LinearLayout panel = card();
        EditText currentPassword = input("Hasło tymczasowe / obecne", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        EditText newPassword = input("Nowe hasło (minimum 8 znaków)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        EditText confirmPassword = input("Powtórz nowe hasło", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        panel.addView(text("Obecne hasło", 11, MUTED, true));
        panel.addView(currentPassword);
        panel.addView(text("Nowe hasło", 11, MUTED, true));
        panel.addView(newPassword);
        panel.addView(text("Powtórzenie hasła", 11, MUTED, true));
        panel.addView(confirmPassword);
        if (errorMessage != null && !errorMessage.trim().isEmpty()) {
            TextView error = text(errorMessage, 12, Color.rgb(255, 139, 139), false);
            error.setPadding(0, dp(12), 0, 0);
            panel.addView(error);
        }
        panel.addView(actionButton("Zapisz nowe hasło i kontynuuj", () -> {
            String oldValue = currentPassword.getText().toString();
            String nextValue = newPassword.getText().toString();
            String confirmValue = confirmPassword.getText().toString();
            if (oldValue.isEmpty() || nextValue.length() < 8 || !nextValue.equals(confirmValue)) {
                Toast.makeText(this, "Wpisz obecne hasło, nowe hasło (min. 8 znaków) i identyczne powtórzenie.", Toast.LENGTH_LONG).show();
                return;
            }
            if (requestInProgress) return;
            requestInProgress = true;
            showLoading("Zabezpieczanie konta…");
            io.execute(() -> {
                try {
                    JSONObject change = new JSONObject();
                    change.put("currentPassword", oldValue);
                    change.put("newPassword", nextValue);
                    change.put("revokeOtherSessions", true);
                    api.post("/api/auth/change-password", change);
                    JSONObject confirmed = new JSONObject();
                    confirmed.put("changed", true);
                    api.post("/api/tester/password", confirmed);
                    JSONObject me = api.get("/api/me");
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        currentMe = me;
                        continueAfterAuthentication();
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        showForcedPasswordChange(error.getMessage() == null ? "Nie udało się zmienić hasła." : error.getMessage());
                    });
                }
            });
        }), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54)));
        content.addView(panel);
        scroll.addView(content);
        setContentView(scroll);
    }

    private void checkTesterScreenLock() {
        io.execute(() -> {
            try {
                JSONObject lock = api.get("/api/screen-lock");
                runOnUiThread(() -> {
                    if (lock.optBoolean("enabled")) showScreenLock(lock);
                    else openSection("home");
                });
            } catch (Exception error) {
                runOnUiThread(() -> openSection("home"));
            }
        });
    }

    private void showScreenLock(JSONObject config) {
        screenLockActive = true;
        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setGravity(Gravity.CENTER);
        outer.setPadding(dp(20), dp(28), dp(20), dp(28));
        outer.setBackgroundColor(Color.rgb(38, 41, 47));

        LinearLayout frame = new LinearLayout(this);
        frame.setOrientation(LinearLayout.VERTICAL);
        frame.setPadding(dp(20), dp(22), dp(20), dp(22));
        frame.setBackground(rounded(Color.rgb(56, 59, 66), 24, Color.rgb(92, 96, 105)));
        TextView mark = text("BrawlDaily", 14, ACCENT, true);
        mark.setGravity(Gravity.CENTER);
        mark.setPadding(0, 0, 0, dp(12));
        frame.addView(mark);

        Bitmap lockBitmap = decodeEditorImage(config.optString("imageDataUrl", ""));
        if (lockBitmap != null) {
            ImageView image = new ImageView(this);
            image.setImageBitmap(lockBitmap);
            image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            frame.addView(image, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(190)));
        }

        TextView heading = text(config.optString("heading", "Wrócimy wkrótce"), 23, WHITE, true);
        heading.setGravity(Gravity.CENTER);
        heading.setPadding(0, dp(18), 0, dp(8));
        frame.addView(heading);
        TextView message = text(config.optString("message", "Aplikacja jest obecnie aktualizowana."), 14, Color.rgb(218, 218, 222), false);
        message.setGravity(Gravity.CENTER);
        message.setPadding(0, dp(4), 0, dp(18));
        frame.addView(message);
        TextView deadline = text("Planowane zakończenie: " + config.optString("endsAt", "—"), 11, MUTED, false);
        deadline.setGravity(Gravity.CENTER);
        frame.addView(deadline);

        if (currentMe.optBoolean("isAdmin")) {
            Button admin = actionButton("Przełącz konto administratora", this::signOut);
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
            params.topMargin = dp(18);
            frame.addView(admin, params);
        }
        outer.addView(frame, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(outer);
    }

    @Override public void onBackPressed() {
        if (screenLockActive) return;
        super.onBackPressed();
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable rounded(int color, int radius, int strokeColor) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(radius));
        if (strokeColor != Color.TRANSPARENT) drawable.setStroke(dp(1), strokeColor);
        return drawable;
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setIncludeFontPadding(true);
        return view;
    }

    private Button actionButton(String title, Runnable action) {
        Button button = new Button(this);
        button.setText(title);
        button.setTextColor(BG);
        button.setTextSize(13);
        button.setAllCaps(false);
        button.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        button.setBackground(rounded(ACCENT, 16, Color.TRANSPARENT));
        button.setPadding(dp(16), dp(8), dp(16), dp(8));
        button.setOnClickListener(v -> action.run());
        return button;
    }

    private LinearLayout vertical() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(dp(18), dp(10), dp(18), dp(20));
        return layout;
    }

    private void showLoading(String message) {
        LinearLayout layout = vertical();
        layout.setGravity(Gravity.CENTER);
        TextView mark = text("✦", 52, ACCENT, true);
        mark.setGravity(Gravity.CENTER);
        layout.addView(mark);
        TextView brand = text("BrawlDaily", 26, WHITE, true);
        brand.setGravity(Gravity.CENTER);
        layout.addView(brand);
        ProgressBar progress = new ProgressBar(this);
        layout.addView(progress);
        TextView caption = text(message, 13, MUTED, false);
        caption.setGravity(Gravity.CENTER);
        caption.setPadding(0, dp(12), 0, 0);
        layout.addView(caption);
        setContentView(layout);
    }

    private void showLogin(String message) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout content = vertical();
        content.setGravity(Gravity.CENTER_VERTICAL);

        TextView mark = text("✦", 66, ACCENT, true);
        mark.setGravity(Gravity.CENTER);
        content.addView(mark);
        TextView title = text("BrawlDaily", 30, WHITE, true);
        title.setGravity(Gravity.CENTER);
        content.addView(title);
        TextView subtitle = text("Twoje misje, nagrody i statystyki Brawl Stars.", 14, MUTED, false);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setPadding(0, dp(6), 0, dp(26));
        content.addView(subtitle);

        LinearLayout card = card();
        card.addView(text("Zaloguj się", 20, WHITE, true));
        TextView emailLabel = text("Adres e-mail", 12, MUTED, true);
        emailLabel.setPadding(0, dp(18), 0, dp(5));
        card.addView(emailLabel);
        EditText email = input("E-mail", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        card.addView(email);
        TextView passwordLabel = text("Hasło", 12, MUTED, true);
        passwordLabel.setPadding(0, dp(14), 0, dp(5));
        card.addView(passwordLabel);
        EditText password = input("Hasło", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        card.addView(password);
        if (message != null) {
            TextView error = text(message, 12, Color.rgb(255, 139, 139), false);
            error.setPadding(0, dp(14), 0, 0);
            card.addView(error);
        }
        card.addView(actionButton("Zaloguj się", () -> signIn(email.getText().toString().trim(), password.getText().toString())),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
        card.addView(actionButton("Utwórz nowe konto", () -> showSignUp(null)),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
        TextView note = text("Logowanie i rejestracja korzystają z tych samych kont BrawlDaily.", 11, MUTED, false);
        note.setPadding(0, dp(14), 0, 0);
        card.addView(note);
        content.addView(card, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView footer = text("Konto, postępy i saldo pozostają zapisane w dotychczasowej bazie danych.", 11, MUTED, false);
        footer.setGravity(Gravity.CENTER);
        footer.setPadding(dp(16), dp(20), dp(16), dp(12));
        content.addView(footer);
        scroll.addView(content);
        setContentView(scroll);
    }

    private void showSignUp(String message) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout content = vertical();
        content.setGravity(Gravity.CENTER_VERTICAL);
        TextView mark = text("✦", 62, ACCENT, true);
        mark.setGravity(Gravity.CENTER);
        content.addView(mark);
        TextView title = text("Utwórz konto BrawlDaily", 25, WHITE, true);
        title.setGravity(Gravity.CENTER);
        content.addView(title);
        TextView subtitle = text("Jedno konto do misji, nagród, BrawlCoins i całego ekosystemu BrawlDaily.", 13, MUTED, false);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setPadding(0, dp(8), 0, dp(22));
        content.addView(subtitle);

        LinearLayout panel = card();
        EditText name = input("Nazwa wyświetlana", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        EditText email = input("Adres e-mail", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password = input("Hasło (minimum 8 znaków)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        panel.addView(text("Nazwa", 11, MUTED, true));
        panel.addView(name);
        panel.addView(text("Adres e-mail", 11, MUTED, true));
        panel.addView(email);
        panel.addView(text("Hasło", 11, MUTED, true));
        panel.addView(password);
        if (message != null && !message.isEmpty()) {
            TextView error = text(message, 12, Color.rgb(255, 139, 139), false);
            error.setPadding(0, dp(12), 0, 0);
            panel.addView(error);
        }
        panel.addView(actionButton("Utwórz konto", () -> signUp(
                name.getText().toString().trim(), email.getText().toString().trim(), password.getText().toString())),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
        panel.addView(actionButton("Mam już konto — zaloguj się", () -> showLogin(null)),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
        content.addView(panel);
        TextView note = text("Twoje dane są zapisywane w tym samym systemie kont i bazie danych, z których korzysta BrawlDaily.", 11, MUTED, false);
        note.setGravity(Gravity.CENTER);
        note.setPadding(dp(16), dp(18), dp(16), dp(12));
        content.addView(note);
        scroll.addView(content);
        setContentView(scroll);
    }

    private void signUp(String name, String email, String password) {
        if (requestInProgress) return;
        if (name.isEmpty() || email.isEmpty() || password.length() < 8) {
            Toast.makeText(this, "Uzupełnij nazwę, prawidłowy e-mail i hasło (minimum 8 znaków).", Toast.LENGTH_LONG).show();
            return;
        }
        requestInProgress = true;
        showLoading("Tworzenie konta BrawlDaily…");
        io.execute(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("name", name);
                payload.put("email", email);
                payload.put("password", password);
                api.post("/api/auth/sign-up/email", payload);
                JSONObject me = api.get("/api/me");
                if (!me.optBoolean("authenticated")) throw new IOException("Konto utworzono, ale nie udało się potwierdzić sesji. Zaloguj się ponownie.");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    currentMe = me;
                    Toast.makeText(this, "Konto BrawlDaily zostało utworzone.", Toast.LENGTH_SHORT).show();
                    continueAfterAuthentication();
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    String message = error.getMessage() == null ? "Nie udało się utworzyć konta." : error.getMessage();
                    showSignUp(message);
                });
            }
        });
    }

    private EditText input(String hint, int inputType) {
        EditText view = new EditText(this);
        view.setSingleLine(true);
        view.setTextSize(14);
        view.setTextColor(WHITE);
        view.setHintTextColor(MUTED);
        view.setHint(hint);
        view.setInputType(inputType);
        view.setPadding(dp(14), 0, dp(14), 0);
        view.setBackground(rounded(SURFACE_ALT, 13, Color.rgb(80, 66, 96)));
        return view;
    }

    private void signIn(String email, String password) {
        if (requestInProgress) return;
        if (email.isEmpty() || password.isEmpty()) {
            Toast.makeText(this, "Wpisz adres e-mail i hasło.", Toast.LENGTH_SHORT).show();
            return;
        }
        requestInProgress = true;
        showLoading("Logowanie…");
        io.execute(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("email", email);
                payload.put("password", password);
                api.post("/api/auth/sign-in/email", payload);
                JSONObject me = api.get("/api/me");
                if (!me.optBoolean("authenticated")) throw new IOException("Nie udało się potwierdzić sesji.");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    currentMe = me;
                    continueAfterAuthentication();
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    showLogin(error.getMessage() == null ? "Logowanie nie powiodło się." : error.getMessage());
                });
            }
        });
    }

    private void openSection(String id) {
        if ("editor".equals(activeSection) && !"editor".equals(id)) {
            if (nativeEditorSaveInFlight) {
                Toast.makeText(this, "Trwa zapisywanie edytora. Poczekaj na zakończenie.", Toast.LENGTH_SHORT).show();
                return;
            }
            if (!allowEditorNavigationOnce && nativeEditorHasUnsavedChanges()) {
                new android.app.AlertDialog.Builder(this)
                        .setTitle("Niezapisane zmiany w edytorze")
                        .setMessage("Masz zmiany, których jeszcze nie zapisano. Odrzucić je i przejść do innej sekcji?")
                        .setNegativeButton("Zostań w edytorze", null)
                        .setPositiveButton("Odrzuć i przejdź", (dialog, which) -> {
                            allowEditorNavigationOnce = true;
                            openSection(id);
                        }).show();
                return;
            }
            allowEditorNavigationOnce = false;
        }
        screenLockActive = false;
        activeSection = id;
        buildAppShell();
        if ("home".equals(id)) {
            loadHome();
            return;
        }
        if ("more".equals(id)) {
            renderModuleList();
            return;
        }
        if ("editor".equals(id)) {
            loadEditor();
            return;
        }
        Module module = findModule(id);
        if (module == null) {
            addTextCard("Ta sekcja nie została jeszcze podłączona.", MUTED);
            return;
        }
        if ("tester-tools".equals(id) && !currentMe.optBoolean("isTester")) {
            addTextCard("Narzędzia są dostępne wyłącznie dla przypisanych kont testerów.", Color.rgb(255, 139, 139));
            return;
        }
        if (("admin".equals(id) || id.startsWith("admin-")) && !currentMe.optBoolean("isAdmin")) {
            addTextCard("To konto nie ma uprawnień administratora.", Color.rgb(255, 139, 139));
            return;
        }
        loadModule(module);
    }

    private Module findModule(String id) {
        for (Module module : modules) if (module.id.equals(id)) return module;
        return null;
    }

    private String sectionTitle(String id) {
        if ("home".equals(id)) return "Start";
        if ("more".equals(id)) return "Wszystkie moduły";
        if ("editor".equals(id)) return "Edytor aplikacji";
        Module module = findModule(id);
        return module == null ? "BrawlDaily" : module.title;
    }

    private void buildAppShell() {
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);

        LinearLayout topBar = new LinearLayout(this);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(18), dp(12), dp(12), dp(10));
        TextView brand = text("✦", 25, ACCENT, true);
        brand.setPadding(0, 0, dp(10), 0);
        topBar.addView(brand);

        LinearLayout titleBox = new LinearLayout(this);
        titleBox.setOrientation(LinearLayout.VERTICAL);
        TextView title = text(sectionTitle(activeSection), 18, WHITE, true);
        JSONObject user = currentMe.optJSONObject("user");
        TextView account = text(user == null ? "BrawlDaily" : user.optString("name", "BrawlDaily"), 11, MUTED, false);
        titleBox.addView(title);
        titleBox.addView(account);
        topBar.addView(titleBox, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        TextView logout = text("Wyloguj", 12, ACCENT, true);
        logout.setPadding(dp(8), dp(10), dp(8), dp(10));
        logout.setOnClickListener(v -> signOut());
        topBar.addView(logout);
        root.addView(topBar);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(false);
        pageContent = vertical();
        scroll.addView(pageContent);
        root.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        statusLine = text("", 10, MUTED, false);
        statusLine.setPadding(dp(18), dp(5), dp(18), dp(5));
        root.addView(statusLine);

        HorizontalScrollView navScroll = new HorizontalScrollView(this);
        navScroll.setHorizontalScrollBarEnabled(false);
        LinearLayout nav = new LinearLayout(this);
        nav.setPadding(dp(8), dp(9), dp(8), dp(12));
        nav.setBackgroundColor(Color.rgb(17, 13, 26));
        addNavButton(nav, "Start", "home");
        addNavButton(nav, "Konto BS", "connect");
        addNavButton(nav, "Misje", "missions");
        addNavButton(nav, "Market", "market");
        addNavButton(nav, "BrawlCoins", "wallet");
        addNavButton(nav, "Więcej", "more");
        navScroll.addView(nav);
        root.addView(navScroll);
        setContentView(root);
    }

    private void addNavButton(LinearLayout nav, String label, String id) {
        TextView button = text(label, 12, activeSection.equals(id) ? BG : WHITE, true);
        button.setGravity(Gravity.CENTER);
        button.setPadding(dp(14), dp(10), dp(14), dp(10));
        button.setBackground(rounded(activeSection.equals(id) ? ACCENT : SURFACE_ALT, 18, Color.TRANSPARENT));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(42));
        params.setMargins(dp(4), 0, dp(4), 0);
        nav.addView(button, params);
        button.setOnClickListener(v -> openSection(id));
    }

    private LinearLayout card() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(16), dp(14), dp(16), dp(14));
        card.setBackground(rounded(SURFACE, 18, Color.rgb(59, 47, 74)));
        return card;
    }

    private void addCard(View view) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.setMargins(0, 0, 0, dp(12));
        pageContent.addView(view, params);
    }

    private void addTextCard(String message, int color) {
        LinearLayout panel = card();
        panel.addView(text(message, 13, color, false));
        addCard(panel);
    }

    private void addHero(String title, String subtitle) {
        LinearLayout hero = card();
        hero.setPadding(dp(20), dp(22), dp(20), dp(22));
        hero.setBackground(rounded(Color.rgb(42, 30, 55), 24, Color.rgb(93, 65, 103)));
        hero.addView(text("BRAWLDAILY  /  TWOJE CENTRUM GRACZA", 10, ACCENT, true));
        TextView headline = text(title, 25, WHITE, true);
        headline.setPadding(0, dp(12), 0, dp(6));
        hero.addView(headline);
        hero.addView(text(subtitle, 13, MUTED, false));
        addCard(hero);
    }

    private void addMetric(String title, String value, String description) {
        LinearLayout panel = card();
        panel.addView(text(title, 12, MUTED, true));
        TextView number = text(value, 22, WHITE, true);
        number.setPadding(0, dp(4), 0, dp(2));
        panel.addView(number);
        panel.addView(text(description, 11, MUTED, false));
        addCard(panel);
    }

    private void addSectionCard(String title, String description, String section) {
        LinearLayout panel = card();
        panel.addView(text(title, 16, WHITE, true));
        TextView desc = text(description, 12, MUTED, false);
        desc.setPadding(0, dp(6), 0, dp(10));
        panel.addView(desc);
        panel.addView(actionButton("Otwórz", () -> openSection(section)));
        addCard(panel);
    }

    private void loadHome() {
        setStatus("Ładowanie danych konta…");
        io.execute(() -> {
            try {
                JSONObject me = api.get("/api/me");
                JSONObject editor = api.get("/api/site-builder?path=%2Fnative-home");
                runOnUiThread(() -> {
                    currentMe = me;
                    renderHome(me, editor.optJSONObject("document"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> addTextCard("Nie udało się pobrać danych: " + error.getMessage(), Color.rgb(255, 139, 139)));
            }
        });
    }

    private String editorText(JSONObject elements, String id, String fallback) {
        JSONObject item = elements == null ? null : elements.optJSONObject(id);
        return item == null ? fallback : item.optString("text", fallback);
    }

    private void renderHome(JSONObject me, JSONObject document) {
        pageContent.removeAllViews();
        JSONObject elements = document == null ? null : document.optJSONObject("elements");
        String heroTitle = editorText(elements, "builder:native-home-title", "Witaj w BrawlDaily");
        String heroDescription = editorText(elements, "builder:native-home-subtitle",
                "Codzienne misje, osiągnięcia i nagrody dla graczy Brawl Stars.");
        addHero(heroTitle, heroDescription);
        renderNativeHomeElements(elements);

        JSONObject user = me.optJSONObject("user");
        JSONObject profile = me.optJSONObject("profile");
        String display = profile == null
                ? (user == null ? "Graczu" : user.optString("name", "Graczu"))
                : profile.optString("display_name", "Graczu");
        addMetric("Cześć, " + display, "Twoje konto jest połączone z BrawlDaily.",
                "Dane profilu są wczytywane z dotychczasowego konta.");
        addMetric("Saldo BrawlCoins", me.optString("balance", "0") + " BC",
                "Otwórz portfel, aby zobaczyć pełną historię.");
        addSectionCard("Konto Brawl Stars", "Połącz grę, zweryfikuj własność konta i synchronizuj postęp.", "connect");
        addSectionCard("Misje i osiągnięcia", "Sprawdź postęp i odbieraj nagrody za aktywność.", "missions");
        addSectionCard("Dropy i Boxy", "Otwórz dostępne nagrody i sprawdź stan programu.", "rewards");
        addSectionCard("Market i ekwipunek", "Przeglądaj przedmioty oraz wyposażenie.", "market");
        addSectionCard("Twój profil", "Zarządzaj nazwą, opisem i prywatnością.", "profile");
        if (me.optBoolean("isAdmin")) addSectionCard("Panel administratora", "Zarządzanie projektem i edytor aplikacji.", "admin");
        setStatus("Połączono z istniejącym kontem i bazą danych.");
    }

    private void loadModule(Module module) {
        setStatus("Pobieranie: " + module.title + "…");
        pageContent.removeAllViews();
        addTextCard("Wczytywanie danych…", MUTED);
        io.execute(() -> {
            try {
                JSONObject data = api.get(module.route);
                JSONObject catalog = null;
                JSONObject nativePageDocument = null;
                String nativePagePath = nativeEditorPathForSection(module.id);
                if (nativePagePath != null) {
                    nativePageDocument = api.get("/api/site-builder?path=" + Uri.encode(nativePagePath)).optJSONObject("document");
                }
                JSONObject seasonTasks = null;
                JSONObject seasonCosmetics = null;
                JSONObject endedSeason = null;
                if ("missions".equals(module.id) || "achievements".equals(module.id) || "admin".equals(module.id)) {
                    catalog = api.get("/api/native/catalog");
                }
                if ("seasons".equals(module.id)) {
                    seasonTasks = api.get("/api/seasons/tasks");
                    seasonCosmetics = api.get("/api/seasons/cosmetics");
                    endedSeason = api.get("/api/seasons/ended");
                }
                JSONObject finalCatalog = catalog;
                JSONObject finalNativePageDocument = nativePageDocument;
                JSONObject finalSeasonTasks = seasonTasks;
                JSONObject finalSeasonCosmetics = seasonCosmetics;
                JSONObject finalEndedSeason = endedSeason;
                runOnUiThread(() -> {
                    pageContent.removeAllViews();
                    if ("tester-tools".equals(module.id)) renderTesterTools(data);
                    else if ("data-export".equals(module.id)) renderDataExport(data);
                    else if ("connect".equals(module.id)) renderConnect(data);
                    else if ("market".equals(module.id)) renderMarket(data);
                    else if ("seasons".equals(module.id)) renderSeasons(data, finalSeasonTasks, finalSeasonCosmetics, finalEndedSeason);
                    else if ("missions".equals(module.id)) renderMissions(data, finalCatalog);
                    else if ("achievements".equals(module.id)) renderAchievements(data, finalCatalog);
                    else if ("wallet".equals(module.id)) renderWallet(data);
                    else if ("rewards".equals(module.id)) renderRewards(data);
                    else if ("inventory".equals(module.id)) renderInventory(data);
                    else if ("profile".equals(module.id)) renderProfile(data);
                    else if ("friends".equals(module.id)) renderFriends(data);
                    else if ("reports".equals(module.id)) renderReports(data);
                    else if ("favorites".equals(module.id)) renderFavorites(data);
                    else if ("rankings".equals(module.id)) renderRankings(data);
                    else if ("admin".equals(module.id)) renderAdmin(data, finalCatalog);
                    else if ("admin-testers".equals(module.id)) renderTesters(data);
                    else if ("admin-screen-lock".equals(module.id)) renderScreenLock(data);
                    else if ("admin-seasons".equals(module.id)) renderSeasonAdmin(data);
                    else if ("admin-market".equals(module.id)) renderAdminMarket(data);
                    else if ("admin-rewards".equals(module.id)) renderAdminRewards(data);
                    else if ("admin-season-content".equals(module.id)) renderAdminSeasonContent(data);
                    else if ("admin-navigation".equals(module.id)) renderAdminNavigation(data);
                    else if ("admin-reward-assets".equals(module.id)) renderAdminRewardAssets(data);
                    else if ("admin-site-assets".equals(module.id)) renderAdminSiteAssets(data);
                    else if ("admin-brawlers".equals(module.id)) renderAdminBrawlerAssets(data);
                    else renderJson(data, module.title);
                    if (finalNativePageDocument != null) {
                        renderNativeHomeElements(finalNativePageDocument.optJSONObject("elements"));
                    }
                    setStatus("Dane pobrane z istniejącego API BrawlDaily.");
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    pageContent.removeAllViews();
                    addTextCard("Nie udało się wczytać sekcji.\n" + error.getMessage(), Color.rgb(255, 139, 139));
                    setStatus("Błąd pobierania danych.");
                });
            }
        });
    }

    private Spinner nativeSpinner(String[] values) {
        Spinner spinner = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, values);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        return spinner;
    }

    private void renderTesterTools(JSONObject data) {
        pageContent.removeAllViews();
        if (!currentMe.optBoolean("isTester")) {
            addTextCard("Ten panel jest dostępny wyłącznie dla przypisanych testerów.", Color.rgb(255, 139, 139));
            return;
        }
        addHero("Narzędzia testera", "Zmiany działają na Twoim koncie testowym i są rejestrowane przez serwer. Nie używaj ich do kont produkcyjnych.");
        addMetric("Saldo BrawlCoins", data.optString("balance", "0") + " BC",
                "Saldo pobrane z prawdziwej księgi transakcji.");
        JSONObject wallet = data.optJSONObject("wallet");
        if (wallet != null) {
            addMetric("Portfel nagród", wallet.optString("brawl_keys", "0") + " kluczy · " +
                    wallet.optString("brawl_boxes", "0") + " Boxów · " +
                    wallet.optString("box_fragments", "0") + " fragmentów", "Stan konta testowego.");
        }
        JSONObject snapshot = data.optJSONObject("latestSnapshot");
        if (snapshot != null) {
            addMetric("Statystyki Brawl Stars", snapshot.optString("trophies", "0") + " pucharków · " +
                    snapshot.optString("highest_trophies", "0") + " rekord · " +
                    snapshot.optString("victories", "0") + " zwycięstw", "Ostatni zsynchronizowany snapshot.");
            addTextCard("Ostatnia aktualizacja: " + snapshot.optString("created_at", "—") +
                    "  ·  XP: " + snapshot.optString("exp_points", "0"), MUTED);
        }
        JSONObject linked = data.optJSONObject("linkedAccount");
        if (linked != null) addTextCard("Połączone konto: " + linked.optString("name") + "  ·  #" +
                linked.optString("tag") + "  ·  " + linked.optString("trophies") + " pucharków", MUTED);
        addMetric("Odebrane misje", data.optString("missionClaims", "0"),
                "Liczba zapisanych odbiorów misji.");
        addMetric("Zakupy Marketu", data.optString("purchases", "0"),
                "Liczba zakupionych przedmiotów.");

        TextView currencyHeading = text("Korekty walut", 17, ACCENT, true);
        currencyHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(currencyHeading);
        LinearLayout currency = card();
        Spinner currencyType = nativeSpinner(new String[]{"bc", "xp", "keys", "fragments", "box"});
        Spinner currencyDirection = nativeSpinner(new String[]{"add", "remove"});
        EditText currencyAmount = input("Ilość (1–100000)", InputType.TYPE_CLASS_NUMBER);
        currencyAmount.setText("100");
        currency.addView(text("Waluta", 11, MUTED, true));
        currency.addView(currencyType);
        currency.addView(text("Operacja", 11, MUTED, true));
        currency.addView(currencyDirection);
        currency.addView(currencyAmount);
        currency.addView(actionButton("Zastosuj korektę waluty", () -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", "currency");
                body.put("currency", String.valueOf(currencyType.getSelectedItem()));
                body.put("direction", String.valueOf(currencyDirection.getSelectedItem()));
                body.put("amount", Integer.parseInt(currencyAmount.getText().toString().trim()));
                postTesterTool(body, "Zaktualizowano walutę testera.");
            } catch (Exception error) {
                Toast.makeText(this, "Wpisz prawidłową ilość.", Toast.LENGTH_SHORT).show();
            }
        }));
        addCard(currency);

        TextView statsHeading = text("Korekty statystyk", 17, ACCENT, true);
        statsHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(statsHeading);
        LinearLayout stats = card();
        Spinner statType = nativeSpinner(new String[]{"trophies", "highest_trophies", "victories", "season_xp"});
        Spinner statDirection = nativeSpinner(new String[]{"add", "remove"});
        EditText statAmount = input("Ilość (1–100000)", InputType.TYPE_CLASS_NUMBER);
        statAmount.setText("10");
        stats.addView(statType);
        stats.addView(statDirection);
        stats.addView(statAmount);
        stats.addView(actionButton("Zastosuj korektę statystyki", () -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", "stat");
                body.put("stat", String.valueOf(statType.getSelectedItem()));
                body.put("direction", String.valueOf(statDirection.getSelectedItem()));
                body.put("amount", Integer.parseInt(statAmount.getText().toString().trim()));
                postTesterTool(body, "Zaktualizowano statystykę testera.");
            } catch (Exception error) {
                Toast.makeText(this, "Wpisz prawidłową wartość.", Toast.LENGTH_SHORT).show();
            }
        }));
        addCard(stats);

        TextView itemsHeading = text("Przedmioty Marketu", 17, ACCENT, true);
        itemsHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(itemsHeading);
        JSONArray marketItems = data.optJSONArray("marketItems");
        if (marketItems != null && marketItems.length() > 0) {
            ArrayList<String> itemIds = new ArrayList<>();
            ArrayList<String> itemLabels = new ArrayList<>();
            for (int i = 0; i < marketItems.length(); i++) {
                JSONObject item = marketItems.optJSONObject(i);
                if (item == null) continue;
                itemIds.add(item.optString("id"));
                itemLabels.add(item.optString("name") + "  ·  " + item.optString("category") +
                        (item.optBoolean("owned") ? "  ·  posiadany" : ""));
            }
            Spinner itemSpinner = nativeSpinner(itemLabels.toArray(new String[0]));
            Spinner itemDirection = nativeSpinner(new String[]{"add", "remove"});
            LinearLayout panel = card();
            panel.addView(itemSpinner);
            panel.addView(itemDirection);
            panel.addView(actionButton("Zmień posiadanie przedmiotu", () -> {
                int selected = itemSpinner.getSelectedItemPosition();
                if (selected < 0 || selected >= itemIds.size()) return;
                try {
                    JSONObject body = new JSONObject();
                    body.put("action", "item");
                    body.put("itemId", itemIds.get(selected));
                    body.put("direction", String.valueOf(itemDirection.getSelectedItem()));
                    postTesterTool(body, "Zaktualizowano stan przedmiotu.");
                } catch (JSONException error) {
                    Toast.makeText(this, "Nie udało się przygotować żądania.", Toast.LENGTH_SHORT).show();
                }
            }));
            addCard(panel);
        } else addTextCard("Brak dostępnych przedmiotów Marketu.", MUTED);

        TextView rewardsHeading = text("Symulacja Dropów i Boxów", 17, ACCENT, true);
        rewardsHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(rewardsHeading);
        LinearLayout rewards = card();
        Spinner rewardKind = nativeSpinner(new String[]{"drop", "box"});
        rewards.addView(rewardKind);
        rewards.addView(actionButton("Zasymuluj losowanie (bez przyznawania)", () ->
                openTesterReward(String.valueOf(rewardKind.getSelectedItem()), false)));
        rewards.addView(actionButton("Wylosuj i przyznaj nagrodę", () ->
                new android.app.AlertDialog.Builder(this).setTitle("Przyznać prawdziwą nagrodę?")
                        .setMessage("Nagroda zostanie zapisana w portfelu testowym i historii nagród.")
                        .setNegativeButton("Anuluj", null)
                        .setPositiveButton("Przyznaj", (dialog, which) ->
                                openTesterReward(String.valueOf(rewardKind.getSelectedItem()), true)).show()));
        addCard(rewards);

        JSONArray ledger = data.optJSONArray("ledger");
        JSONArray history = data.optJSONArray("rewardHistory");
        TextView historyHeading = text("Ostatnia aktywność testera", 17, ACCENT, true);
        historyHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(historyHeading);
        if (ledger != null) for (int i = 0; i < ledger.length(); i++) {
            JSONObject entry = ledger.optJSONObject(i);
            if (entry == null) continue;
            addTextCard(entry.optString("reason") + "  ·  " +
                    (entry.optInt("amount") > 0 ? "+" : "") + entry.optString("amount") + " BC  ·  " +
                    entry.optString("created_at"), MUTED);
        }
        if (history != null) for (int i = 0; i < history.length(); i++) {
            JSONObject entry = history.optJSONObject(i);
            if (entry == null) continue;
            addTextCard("Nagroda: " + entry.optString("source") + "  ·  " +
                    entry.optString("created_at") + "  ·  " + entry.optString("rewards"), MUTED);
        }

        LinearLayout reset = card();
        reset.addView(text("Reset postępu konta testowego", 15, Color.rgb(255, 139, 139), true));
        reset.addView(text("Usuwa postęp, misje, saldo, ekwipunek, historię nagród, link do Brawl Stars i statystyki. Samo konto oraz uprawnienie testera pozostają.", 11, MUTED, false));
        reset.addView(actionButton("Resetuj postęp testera", this::confirmTesterReset));
        addCard(reset);
    }

    private void postTesterTool(JSONObject body, String successMessage) {
        if (requestInProgress) return;
        requestInProgress = true;
        setStatus("Zapisywanie zmian testowych…");
        io.execute(() -> {
            try {
                api.post("/api/tester/tools", body);
                JSONObject updated = api.get("/api/tester/tools");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, successMessage, Toast.LENGTH_SHORT).show();
                    renderTesterTools(updated);
                    setStatus("Narzędzia testera zaktualizowane.");
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Błąd narzędzi testera: " + error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void openTesterReward(String kind, boolean grant) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", "open");
                body.put("kind", kind);
                if (grant) body.put("mode", "grant");
                JSONObject result = api.post("/api/tester/tools", body);
                JSONObject updated = api.get("/api/tester/tools");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    String rewardText = result.optJSONArray("rewards") == null ? "—" : result.optJSONArray("rewards").toString();
                    new android.app.AlertDialog.Builder(this)
                            .setTitle(grant ? "Nagroda przyznana" : "Wynik symulacji")
                            .setMessage((grant ? "Nagroda została zapisana na koncie testowym.\n\n" : "Symulacja nie zmieniła konta.\n\n") + rewardText)
                            .setPositiveButton("OK", null)
                            .show();
                    renderTesterTools(updated);
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void confirmTesterReset() {
        EditText confirmation = input("Wpisz RESET, aby potwierdzić", InputType.TYPE_CLASS_TEXT);
        new android.app.AlertDialog.Builder(this).setTitle("Uwaga — reset danych testowych")
                .setMessage("Ta operacja nieodwracalnie wyczyści postęp i dane testowe konta.")
                .setView(confirmation)
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Resetuj", (dialog, which) -> {
                    try {
                        JSONObject body = new JSONObject();
                        body.put("action", "reset");
                        body.put("confirmation", confirmation.getText().toString().trim());
                        postTesterTool(body, "Wyczyszczono postęp konta testowego.");
                    } catch (JSONException error) {
                        Toast.makeText(this, "Nie udało się przygotować resetu.", Toast.LENGTH_SHORT).show();
                    }
                }).show();
    }

    private void renderDataExport(JSONObject data) {
        pageContent.removeAllViews();
        pendingExportJson = null;
        addHero("Eksport danych BrawlDaily",
                "Pobierz kopię danych przypisanych do Twojego konta. Plik JSON zawiera profil, połączone konto, historię BrawlCoins, misje, osiągnięcia, statystyki, znajomych, ulubione i zgłoszenia.");
        JSONObject profile = data.optJSONArray("profile") == null ? null : data.optJSONArray("profile").optJSONObject(0);
        JSONObject linked = data.optJSONArray("linkedAccount") == null ? null : data.optJSONArray("linkedAccount").optJSONObject(0);
        addMetric("Profil", profile == null ? "Brak" : "Dostępny", "Dane profilu użytkownika.");
        addMetric("Konto Brawl Stars", linked == null ? "Niepołączone" : linked.optString("name", linked.optString("tag")),
                "Informacje o powiązanym koncie.");
        addMetric("Transakcje BrawlCoins", String.valueOf(data.optJSONArray("ledger") == null ? 0 : data.optJSONArray("ledger").length()),
                "Historia wszystkich zapisanych transakcji.");
        addMetric("Odebrane misje", String.valueOf(data.optJSONArray("missionClaims") == null ? 0 : data.optJSONArray("missionClaims").length()),
                "Historia odebranych nagród za misje.");
        addMetric("Osiągnięcia", String.valueOf(data.optJSONArray("achievements") == null ? 0 : data.optJSONArray("achievements").length()),
                "Odblokowane i odebrane osiągnięcia.");
        addMetric("Bitwy i migawki", String.valueOf(data.optJSONArray("battles") == null ? 0 : data.optJSONArray("battles").length()) +
                " / " + String.valueOf(data.optJSONArray("snapshots") == null ? 0 : data.optJSONArray("snapshots").length()),
                "Zapisane statystyki i historia bitew.");
        try {
            pendingExportJson = data.toString(2);
        } catch (JSONException error) {
            pendingExportJson = data.toString();
        }
        final int exportLength = pendingExportJson.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
        addTextCard("Plik zostanie zapisany lokalnie jako brawldaily-export.json. Rozmiar kopii: " +
                String.format(Locale.ROOT, "%.1f KB", exportLength / 1024.0), MUTED);
        addCard(actionButton("Zapisz eksport JSON na telefonie", this::chooseExportDestination));
        addTextCard("Eksport zawiera prywatne dane konta. Zapisz plik w bezpiecznym miejscu i nie udostępniaj go publicznie.", Color.rgb(255, 190, 110));
    }

    private void chooseExportDestination() {
        if (pendingExportJson == null || pendingExportJson.isEmpty()) {
            Toast.makeText(this, "Najpierw pobierz dane do eksportu.", Toast.LENGTH_SHORT).show();
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "brawldaily-export.json");
        try {
            startActivityForResult(intent, SAVE_DATA_EXPORT);
        } catch (Exception error) {
            Toast.makeText(this, "Nie udało się otworzyć wyboru miejsca zapisu.", Toast.LENGTH_LONG).show();
        }
    }

    private void writeDataExport(Uri uri) {
        if (pendingExportJson == null || uri == null) return;
        try (OutputStream output = getContentResolver().openOutputStream(uri, "w")) {
            if (output == null) throw new IOException("Nie udało się otworzyć pliku do zapisu.");
            output.write(pendingExportJson.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            output.flush();
            Toast.makeText(this, "Eksport BrawlDaily zapisany na telefonie.", Toast.LENGTH_LONG).show();
            pendingExportJson = null;
        } catch (Exception error) {
            Toast.makeText(this, "Nie udało się zapisać eksportu: " + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void renderConnect(JSONObject data) {
        pageContent.removeAllViews();
        if (!data.optBoolean("authenticated")) {
            addTextCard("Zaloguj się, aby połączyć konto Brawl Stars.", Color.rgb(255, 139, 139));
            return;
        }
        JSONObject linked = data.optJSONObject("linked");
        if (linked == null || linked == JSONObject.NULL) {
            addHero("Połącz konto Brawl Stars",
                    "Wpisz swój tag gracza, aby BrawlDaily mogło pobierać prawdziwy postęp, statystyki i dane potrzebne do misji.");
            LinearLayout form = card();
            form.addView(text("Tag gracza", 13, ACCENT, true));
            EditText tag = input("#ABC123XYZ", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
            tag.setSingleLine(true);
            form.addView(tag);
            form.addView(text("Znajdziesz go w swoim profilu Brawl Stars pod nazwą gracza. Znak # jest opcjonalny.", 11, MUTED, false));
            form.addView(actionButton("Znajdź i połącz konto", () -> linkBrawlStarsAccount(tag.getText().toString().trim())),
                    new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
            addCard(form);
            addTextCard("Połączenie rozpocznie synchronizację konta. Następnie zweryfikujesz, że to naprawdę Twoje konto, zmieniając ikonę profilu w grze.", MUTED);
            return;
        }

        String status = linked.optString("status", "unverified");
        String statusLabel = "verified".equals(status) ? "Zweryfikowane" :
                "pending".equals(status) ? "Oczekuje na zmianę ikony" : "Wymaga weryfikacji";
        int statusColor = "verified".equals(status) ? Color.rgb(134, 218, 172) :
                "pending".equals(status) ? Color.rgb(255, 190, 110) : ACCENT;
        addHero(linked.optString("name", "Połączone konto"),
                "Tag: #" + linked.optString("tag", "—") + "  ·  Status: " + statusLabel);
        addMetric("Pucharki", linked.optString("trophies", "0"),
                "Aktualne trofea pobrane z API Brawl Stars.");
        addMetric("Poziom doświadczenia", linked.optString("expLevel", "0"),
                "Poziom konta w Brawl Stars.");
        addMetric("Klub", linked.optString("clubName", "").isEmpty() ? "Brak klubu" : linked.optString("clubName"),
                "Dane powiązane z aktualnym tagiem.");
        addTextCard("Status weryfikacji: " + statusLabel, statusColor);
        addTextCard("Ostatnie odświeżenie: " + linked.optString("refreshedAt",
                linked.optString("lastSyncAt", "Jeszcze nie synchronizowano")), MUTED);

        if ("verified".equals(status)) {
            addCard(actionButton("Synchronizuj konto teraz", this::syncBrawlStarsAccount));
            addTextCard("Konto jest zweryfikowane. BrawlDaily może korzystać z zsynchronizowanych statystyk do naliczania postępu misji i osiągnięć.", Color.rgb(134, 218, 172));
        } else if ("pending".equals(status)) {
            addTextCard("1. Otwórz Brawl Stars i zmień ikonę profilu na inną.\n2. Wróć do BrawlDaily.\n3. Naciśnij „Sprawdź zmianę ikony”.\n\nNie przywracaj poprzedniej ikony przed zakończeniem weryfikacji.", Color.rgb(255, 190, 110));
            addCard(actionButton("Sprawdź zmianę ikony", () -> verifyBrawlStarsAccount("check")));
        } else {
            addTextCard("Aby potwierdzić, że jesteś właścicielem konta: rozpocznij weryfikację, zmień ikonę profilu w grze na inną, a następnie wróć tutaj i sprawdź zmianę.", MUTED);
            addCard(actionButton("Rozpocznij weryfikację", () -> verifyBrawlStarsAccount("start")));
        }

        addCard(actionButton("Rozłącz konto Brawl Stars", this::unlinkBrawlStarsAccount));
    }

    private void linkBrawlStarsAccount(String rawTag) {
        String tag = rawTag == null ? "" : rawTag.trim().toUpperCase().replace("#", "").replace("O", "0");
        if (!tag.matches("[0289PYLQGRJCUV]{3,15}")) {
            Toast.makeText(this, "Nieprawidłowy tag. Użyj 3–15 znaków z tagu Brawl Stars.", Toast.LENGTH_LONG).show();
            return;
        }
        if (requestInProgress) return;
        requestInProgress = true;
        setStatus("Wyszukiwanie konta Brawl Stars…");
        io.execute(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("tag", tag);
                JSONObject response = api.post("/api/connect", payload);
                JSONObject linked = response.optJSONObject("linked");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Połączono z kontem " +
                            (linked == null ? tag : linked.optString("name", tag)) + ".", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("connect"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, connectErrorMessage(error), Toast.LENGTH_LONG).show();
                    setStatus("Nie udało się połączyć konta.");
                });
            }
        });
    }

    private String connectErrorMessage(Exception error) {
        String message = error.getMessage() == null ? "" : error.getMessage();
        if (message.contains("invalid")) return "Tag jest nieprawidłowy. Sprawdź go i spróbuj ponownie.";
        if (message.contains("not_found")) return "Nie znaleziono gracza o takim tagu.";
        if (message.contains("rate_limited")) return "Limit zapytań do Brawl Stars. Spróbuj ponownie później.";
        if (message.contains("unavailable")) return "API Brawl Stars jest chwilowo niedostępne.";
        if (message.contains("tester_read_only")) return "Konta testerów mają obecnie tylko odczyt danych.";
        return message.isEmpty() ? "Wystąpił błąd połączenia." : message;
    }

    private void verifyBrawlStarsAccount(String action) {
        if (requestInProgress) return;
        requestInProgress = true;
        setStatus("Sprawdzanie weryfikacji konta…");
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", action);
                JSONObject response = api.post("/api/connect/verify", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    if ("start".equals(action)) {
                        new android.app.AlertDialog.Builder(this)
                                .setTitle("Weryfikacja rozpoczęta")
                                .setMessage("Otwórz Brawl Stars, zmień ikonę profilu na inną i wróć tutaj. Następnie naciśnij „Sprawdź zmianę ikony”.")
                                .setPositiveButton("Rozumiem", (dialog, which) -> loadModule(findModule("connect")))
                                .show();
                    } else if (response.optBoolean("changed") || "verified".equals(response.optString("status"))) {
                        Toast.makeText(this, "Konto Brawl Stars zostało zweryfikowane.", Toast.LENGTH_LONG).show();
                        loadModule(findModule("connect"));
                    } else {
                        Toast.makeText(this, "Ikona jeszcze się nie zmieniła. Zmień ją w grze i sprawdź ponownie.", Toast.LENGTH_LONG).show();
                    }
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, connectErrorMessage(error), Toast.LENGTH_LONG).show();
                    setStatus("Nie udało się zweryfikować konta.");
                });
            }
        });
    }

    private void syncBrawlStarsAccount() {
        if (requestInProgress) return;
        requestInProgress = true;
        setStatus("Synchronizowanie danych Brawl Stars…");
        io.execute(() -> {
            try {
                api.post("/api/sync", new JSONObject());
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Synchronizacja zakończona.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("connect"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, connectErrorMessage(error), Toast.LENGTH_LONG).show();
                    setStatus("Synchronizacja nie powiodła się.");
                });
            }
        });
    }

    private void unlinkBrawlStarsAccount() {
        if (requestInProgress) return;
        new android.app.AlertDialog.Builder(this)
                .setTitle("Rozłączyć konto Brawl Stars?")
                .setMessage("Dane powiązanego konta zostaną odłączone. Historia BrawlDaily i saldo pozostaną na Twoim koncie.")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Rozłącz", (dialog, which) -> {
                    requestInProgress = true;
                    io.execute(() -> {
                        try {
                            api.delete("/api/connect", new JSONObject());
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Rozłączono konto Brawl Stars.", Toast.LENGTH_SHORT).show();
                                loadModule(findModule("connect"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, connectErrorMessage(error), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void renderMarket(JSONObject data) {
        pageContent.removeAllViews();
        addMetric("Dostępne BrawlCoins", data.optString("balance", "0") + " BC",
                "Saldo pochodzi z istniejącej księgi transakcji.");
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("Nie ma teraz dostępnych pojedynczych przedmiotów. Sprawdź pakiety i kolekcje poniżej.", MUTED);
        } else {
            for (int i = 0; i < items.length() && i < 80; i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null) continue;
                LinearLayout panel = card();
                panel.addView(text(item.optString("emoji", "✦") + "  " + item.optString("name", "Przedmiot"), 15, WHITE, true));
                panel.addView(text(item.optString("description", item.optString("category", "")), 11, MUTED, false));
                panel.addView(text(item.optString("price", "—") + " BC  ·  " + item.optString("rarity", "Item"), 12, ACCENT, true));
                if (!item.optBoolean("owned")) {
                    String itemId = item.optString("id");
                    panel.addView(actionButton("Kup przedmiot", () -> purchaseMarketItem(itemId)));
                } else panel.addView(text("W ekwipunku", 11, Color.rgb(134, 218, 172), true));
                addCard(panel);
            }
        }

        JSONArray bundles = data.optJSONArray("bundles");
        if (bundles != null && bundles.length() > 0) {
            TextView heading = text("Pakiety Marketu", 18, ACCENT, true);
            heading.setPadding(0, dp(14), 0, dp(8));
            addCard(heading);
            for (int i = 0; i < bundles.length(); i++) {
                JSONObject bundle = bundles.optJSONObject(i);
                if (bundle == null) continue;
                LinearLayout panel = card();
                panel.addView(text(bundle.optString("emoji", "🎁") + "  " + bundle.optString("name", "Pakiet"), 15, WHITE, true));
                panel.addView(text(bundle.optString("description", ""), 11, MUTED, false));
                panel.addView(text("Cena: " + bundle.optString("price", "—") + " BC  ·  " +
                        bundle.optInt("ownedCount") + "/" + bundle.optInt("totalCount") + " przedmiotów posiadanych", 12, ACCENT, true));
                if (bundle.optBoolean("available")) {
                    String bundleId = bundle.optString("id");
                    panel.addView(actionButton("Kup cały pakiet", () -> purchaseMarketBundle(bundleId)));
                } else panel.addView(text("Pakiet zawiera już posiadany przedmiot lub jest niedostępny.", 10, MUTED, false));
                addCard(panel);
            }
        }

        JSONArray collections = data.optJSONArray("collections");
        if (collections != null && collections.length() > 0) {
            TextView heading = text("Kolekcje i nagrody za komplet", 18, ACCENT, true);
            heading.setPadding(0, dp(14), 0, dp(8));
            addCard(heading);
            for (int i = 0; i < collections.length(); i++) {
                JSONObject collection = collections.optJSONObject(i);
                if (collection == null) continue;
                LinearLayout panel = card();
                panel.addView(text(collection.optString("emoji", "🏆") + "  " + collection.optString("name", "Kolekcja"), 15, WHITE, true));
                panel.addView(text(collection.optString("description", ""), 11, MUTED, false));
                panel.addView(text(collection.optInt("ownedCount") + " / " + collection.optInt("totalCount") +
                        " przedmiotów  ·  " + collection.optInt("completion") + "%", 12, ACCENT, true));
                String reward = collection.optInt("reward_bc") + " BC";
                if (!collection.optString("rewardItemName").isEmpty() && !"null".equals(collection.optString("rewardItemName"))) {
                    reward += " + " + collection.optString("rewardItemName");
                }
                panel.addView(text("Nagroda za komplet: " + reward, 11, MUTED, false));
                if (collection.optBoolean("claimed")) {
                    panel.addView(text("Nagroda odebrana", 11, Color.rgb(134, 218, 172), true));
                } else if (collection.optInt("completion") >= 100) {
                    String collectionId = collection.optString("id");
                    panel.addView(actionButton("Odbierz nagrodę za kolekcję", () -> claimMarketCollection(collectionId)));
                } else {
                    panel.addView(text("Kup brakujące przedmioty, aby odblokować nagrodę.", 10, MUTED, false));
                }
                addCard(panel);
            }
        }

        JSONObject bonuses = data.optJSONObject("bonuses");
        if (bonuses != null) {
            TextView heading = text("Bonusy z wyposażenia", 18, ACCENT, true);
            heading.setPadding(0, dp(14), 0, dp(8));
            addCard(heading);
            for (String key : new String[]{"daily", "weekly", "monthly", "event"}) {
                JSONObject bonus = bonuses.optJSONObject(key);
                if (bonus == null) continue;
                addTextCard(key.toUpperCase(Locale.ROOT) + ": " + bonus.optString("percent", bonus.optString("value", "0")) +
                        "%  ·  limit " + bonus.optString("cap", "—"), MUTED);
            }
        }
    }

    private void purchaseMarketBundle(String bundleId) {
        if (bundleId == null || bundleId.isEmpty() || requestInProgress) return;
        new android.app.AlertDialog.Builder(this).setTitle("Kupić pakiet Marketu?")
                .setMessage("Zakup obejmie wszystkie przedmioty z pakietu i zostanie rozliczony przez serwer.")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Kupuję", (dialog, which) -> {
                    requestInProgress = true;
                    setStatus("Kupowanie pakietu…");
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("bundleId", bundleId);
                            api.post("/api/market", body);
                            JSONObject market = api.get("/api/market");
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Pakiet kupiony.", Toast.LENGTH_SHORT).show();
                                pageContent.removeAllViews();
                                renderMarket(market);
                                setStatus("Pakiet dodany do ekwipunku.");
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                                setStatus("Nie udało się kupić pakietu.");
                            });
                        }
                    });
                }).show();
    }

    private void claimMarketCollection(String collectionId) {
        if (collectionId == null || collectionId.isEmpty() || requestInProgress) return;
        requestInProgress = true;
        setStatus("Odbieranie nagrody za kolekcję…");
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("collectionId", collectionId);
                JSONObject result = api.post("/api/market/collections/claim", body);
                JSONObject market = api.get("/api/market");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Odebrano nagrodę. Saldo: " + result.optString("balance") + " BC.", Toast.LENGTH_LONG).show();
                    pageContent.removeAllViews();
                    renderMarket(market);
                    setStatus("Nagroda za kolekcję odebrana.");
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    setStatus("Nie udało się odebrać nagrody za kolekcję.");
                });
            }
        });
    }

    private void purchaseMarketItem(String itemId) {
        if (itemId == null || itemId.isEmpty() || requestInProgress) return;
        requestInProgress = true;
        setStatus("Realizowanie zakupu…");
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("itemId", itemId);
                api.post("/api/market", body);
                JSONObject data = api.get("/api/market");
                runOnUiThread(() -> {
                    requestInProgress = false;
                    pageContent.removeAllViews();
                    renderMarket(data);
                    setStatus("Zakup zakończony.");
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    setStatus("Nie udało się kupić przedmiotu.");
                });
            }
        });
    }

    private void renderMissions(JSONObject data, JSONObject catalog) {
        JSONObject progress = data.optJSONObject("items");
        JSONArray missions = catalog == null ? null : catalog.optJSONArray("missions");
        if (progress == null || missions == null) {
            renderJson(data, "Misje");
            return;
        }
        addTextCard("Postęp misji jest synchronizowany z Twoim połączonym kontem Brawl Stars i aktywnością w BrawlDaily.", MUTED);
        addMetric("Synchronizacja konta", data.optJSONObject("sync") == null ? "—" :
                data.optJSONObject("sync").optString("status", "Zaktualizowano"),
                "Odświeżenie postępu następuje przy pobieraniu misji.");
        String[] categories = {"daily", "weekly", "monthly", "seasonal", "unlimited"};
        String[] labels = {"Codzienne", "Tygodniowe", "Miesięczne", "Sezonowe", "Bezterminowe"};
        for (int c = 0; c < categories.length; c++) {
            boolean headerAdded = false;
            for (int i = 0; i < missions.length(); i++) {
                JSONObject mission = missions.optJSONObject(i);
                if (mission == null || !categories[c].equals(mission.optString("category"))) continue;
                String id = mission.optString("id");
                JSONObject item = progress.optJSONObject(id);
                if (item == null) continue;
                if (!headerAdded) {
                    TextView header = text(labels[c], 18, ACCENT, true);
                    header.setPadding(0, dp(12), 0, dp(8));
                    addCard(header);
                    headerAdded = true;
                }
                String state = item.optString("state", "unavailable");
                int value = item.optInt("value", 0);
                int target = Math.max(1, item.optInt("target", mission.optInt("target", 1)));
                LinearLayout panel = card();
                panel.addView(text(mission.optString("title", id), 15, WHITE, true));
                panel.addView(text(mission.optString("description", ""), 11, MUTED, false));
                panel.addView(text("Postęp: " + value + " / " + target + " " + mission.optString("unit", ""), 12, WHITE, true));
                panel.addView(text("Nagroda: " + item.optInt("bc", mission.optInt("bc", 0)) + " BC  ·  " + mission.optString("difficulty", ""), 11, ACCENT, true));
                panel.addView(text("Status: " + missionState(state), 11,
                        "ready".equals(state) ? Color.rgb(134, 218, 172) : MUTED, true));
                if ("ready".equals(state)) {
                    String missionId = id;
                    panel.addView(actionButton("Odbierz nagrodę", () -> claimMission(missionId)));
                } else if ("needs_link".equals(state)) {
                    panel.addView(text("Ta misja wymaga połączenia konta Brawl Stars.", 11, Color.rgb(255, 190, 110), false));
                } else if ("locked".equals(state) && item.has("unlockAt")) {
                    panel.addView(text("Odblokowanie: " + item.optString("unlockAt"), 10, MUTED, false));
                }
                addCard(panel);
            }
        }
    }

    private String missionState(String state) {
        switch (state) {
            case "ready": return "Gotowa do odbioru";
            case "claimed": return "Odebrana";
            case "in_progress": return "W trakcie";
            case "needs_link": return "Wymaga połączenia konta";
            case "locked": return "Zablokowana — limit lub czas";
            case "inactive": return "Wyłączona przez administratora";
            case "idle": return "Nierozpoczęta";
            default: return "Niedostępna";
        }
    }

    private void claimMission(String missionId) {
        performApiAction("/api/missions/" + missionId + "/claim", new JSONObject(), "Odebrano nagrodę za misję.");
    }

    private void renderAchievements(JSONObject data, JSONObject catalog) {
        JSONObject states = data.optJSONObject("states");
        JSONArray achievements = catalog == null ? null : catalog.optJSONArray("achievements");
        if (states == null || achievements == null) {
            renderJson(data, "Osiągnięcia");
            return;
        }
        int unlocked = 0;
        for (int i = 0; i < achievements.length(); i++) {
            JSONObject a = achievements.optJSONObject(i);
            if (a != null && ("unlocked".equals(states.optString(a.optString("id"))) ||
                    "claimed".equals(states.optString(a.optString("id"))))) unlocked++;
        }
        addMetric("Odblokowane osiągnięcia", unlocked + " / " + achievements.length(),
                "Warunki są oceniane przez serwer na podstawie Twojego konta.");
        for (int i = 0; i < achievements.length(); i++) {
            JSONObject a = achievements.optJSONObject(i);
            if (a == null) continue;
            String id = a.optString("id");
            String state = states.optString(id, "unavailable");
            LinearLayout panel = card();
            panel.addView(text(a.optString("name", id), 15, WHITE, true));
            panel.addView(text(a.optString("condition", ""), 11, MUTED, false));
            panel.addView(text("Rzadkość: " + a.optString("rarity", "—") + "  ·  Nagroda: " + a.optInt("bc") + " BC", 11, ACCENT, true));
            panel.addView(text("Status: " + achievementState(state), 11,
                    "unlocked".equals(state) ? Color.rgb(134, 218, 172) : MUTED, true));
            if ("unlocked".equals(state)) {
                panel.addView(actionButton("Odbierz osiągnięcie", () -> claimAchievement(id)));
            }
            addCard(panel);
        }
    }

    private String achievementState(String state) {
        switch (state) {
            case "unlocked": return "Odblokowane — odbierz nagrodę";
            case "claimed": return "Odebrane";
            case "locked": return "Jeszcze nieodblokowane";
            default: return "Warunek niedostępny";
        }
    }

    private void claimAchievement(String achievementId) {
        performApiAction("/api/achievements/" + achievementId + "/claim", new JSONObject(),
                "Odebrano nagrodę za osiągnięcie.");
    }

    private void performApiAction(String endpoint, JSONObject body, String successMessage) {
        if (requestInProgress) return;
        requestInProgress = true;
        setStatus("Zapisywanie…");
        io.execute(() -> {
            try {
                api.post(endpoint, body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, successMessage, Toast.LENGTH_SHORT).show();
                    Module module = findModule(activeSection);
                    if (module != null) loadModule(module);
                    else openSection(activeSection);
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    setStatus("Nie udało się wykonać operacji.");
                });
            }
        });
    }

    private void renderAdminMarket(JSONObject data) {
        pageContent.removeAllViews();
        addTextCard("Zarządzaj przedmiotami Marketu. Zmiany trafiają do istniejącej bazy i od razu wpływają na katalog.", MUTED);
        addCard(actionButton("+ Dodaj przedmiot do Marketu", () -> showMarketItemDialog(null)));
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("Brak przedmiotów w tej kategorii.", MUTED);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text(item.optString("emoji", "✦") + "  " + item.optString("name", "Przedmiot"), 14, WHITE, true));
            panel.addView(text(item.optString("category") + " · " + item.optString("rarity") +
                    " · " + item.optString("price") + " BC", 11, ACCENT, true));
            panel.addView(text(item.optString("description", ""), 11, MUTED, false));
            panel.addView(actionButton("Edytuj", () -> showMarketItemDialog(item)));
            panel.addView(actionButton("Archiwizuj", () -> archiveMarketItem(item.optString("id"))));
            addCard(panel);
        }
    }

    private void showMarketItemDialog(JSONObject item) {
        boolean editing = item != null;
        JSONObject current = item == null ? new JSONObject() : item;
        LinearLayout form = vertical();
        EditText name = input("Nazwa przedmiotu", InputType.TYPE_CLASS_TEXT);
        EditText description = input("Opis przedmiotu", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        description.setSingleLine(false);
        description.setMinLines(2);
        EditText category = input("pin / spray / profile_icon / title / profile_theme", InputType.TYPE_CLASS_TEXT);
        EditText rarity = input("common / rare / epic / mythic / legendary / limited", InputType.TYPE_CLASS_TEXT);
        EditText offer = input("standard / new / featured / limited / seasonal / rotating", InputType.TYPE_CLASS_TEXT);
        EditText price = input("Cena w BC", InputType.TYPE_CLASS_NUMBER);
        EditText emoji = input("Emoji", InputType.TYPE_CLASS_TEXT);
        EditText imageUrl = input("Adres HTTPS grafiki (opcjonalnie)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        name.setText(current.optString("name", ""));
        description.setText(current.optString("description", ""));
        category.setText(current.optString("category", "pin"));
        rarity.setText(current.optString("rarity", "rare"));
        offer.setText(current.optString("offer_type", "standard"));
        price.setText(current.has("price") ? current.optString("price") : "100");
        emoji.setText(current.optString("emoji", "✦"));
        imageUrl.setText(current.optString("image_url", ""));
        form.addView(text(editing ? "Edytuj przedmiot" : "Nowy przedmiot", 17, ACCENT, true));
        form.addView(name);
        form.addView(description);
        form.addView(category);
        form.addView(rarity);
        form.addView(offer);
        form.addView(price);
        form.addView(emoji);
        form.addView(imageUrl);
        new android.app.AlertDialog.Builder(this)
                .setTitle(editing ? "Edytuj Market" : "Nowy element Marketu")
                .setView(form)
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Zapisz", (dialog, which) -> saveMarketItem(
                        current.optString("id", ""), name.getText().toString(), description.getText().toString(),
                        category.getText().toString(), rarity.getText().toString(), offer.getText().toString(),
                        price.getText().toString(), emoji.getText().toString(), imageUrl.getText().toString()))
                .show();
    }

    private void saveMarketItem(String id, String name, String description, String category,
                                String rarity, String offer, String price, String emoji, String imageUrl) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "save");
            if (id != null && !id.isEmpty()) body.put("id", id);
            body.put("name", name.trim());
            body.put("description", description.trim());
            body.put("category", category.trim().toLowerCase());
            body.put("rarity", rarity.trim().toLowerCase());
            body.put("offerType", offer.trim().toLowerCase());
            body.put("price", Integer.parseInt(price.trim()));
            body.put("emoji", emoji.trim());
            body.put("imageUrl", imageUrl.trim().isEmpty() ? JSONObject.NULL : imageUrl.trim());
            body.put("featured", "featured".equals(offer.trim().toLowerCase()));
            body.put("bonusConfig", new JSONObject());
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/market", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano przedmiot Marketu.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-market"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (Exception error) {
            Toast.makeText(this, "Sprawdź cenę przedmiotu. " + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void archiveMarketItem(String id) {
        if (requestInProgress || id == null || id.isEmpty()) return;
        new android.app.AlertDialog.Builder(this)
                .setTitle("Archiwizować przedmiot?")
                .setMessage("Przedmiot zostanie ukryty dla nowych zakupów. Istniejące zakupy pozostaną w historii.")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Archiwizuj", (dialog, which) -> {
                    requestInProgress = true;
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("action", "archive");
                            body.put("id", id);
                            api.post("/api/admin/market", body);
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Zarchiwizowano przedmiot.", Toast.LENGTH_SHORT).show();
                                loadModule(findModule("admin-market"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void renderAdminBrawlerAssets(JSONObject response) {
        pageContent.removeAllViews();
        addTextCard("Personalizuj grafiki Brawlerów, gadżetów, gearów, star powers i hiperdoładowań. Każda grafika jest przypisana do konkretnego elementu katalogu Brawl Stars i zapisywana na serwerze.", MUTED);
        JSONArray brawlers = response.optJSONArray("brawlers");
        JSONArray items = response.optJSONArray("items");
        if (brawlers == null || brawlers.length() == 0) {
            addTextCard("Nie udało się pobrać katalogu Brawlerów.", Color.rgb(255, 139, 139));
            return;
        }
        ArrayList<String> ids = new ArrayList<>();
        ArrayList<String> names = new ArrayList<>();
        for (int i = 0; i < brawlers.length(); i++) {
            JSONObject brawler = brawlers.optJSONObject(i);
            if (brawler == null) continue;
            ids.add(brawler.optString("id"));
            names.add(brawler.optString("name") + "  ·  #" + brawler.optString("id"));
        }
        LinearLayout selection = card();
        selection.addView(text("Wybierz Brawlera", 14, ACCENT, true));
        Spinner spinner = nativeSpinner(names.toArray(new String[0]));
        selection.addView(spinner);
        selection.addView(actionButton("Wczytaj wybranego Brawlera", () -> {
            int position = spinner.getSelectedItemPosition();
            if (position >= 0 && position < ids.size()) loadBrawlerAssets(ids.get(position));
        }));
        addCard(selection);
        if (items == null || items.length() == 0) {
            addTextCard("Wybierz Brawlera, aby zobaczyć jego elementy.", MUTED);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text(item.optString("emoji", "🥊") + "  " + item.optString("label", item.optString("key")), 14, WHITE, true));
            panel.addView(text(item.optString("type") + "  ·  " + item.optString("key"), 10, MUTED, false));
            Bitmap image = decodeEditorImage(item.optString("imageDataUrl", ""));
            if (image != null) {
                ImageView preview = new ImageView(this);
                preview.setImageBitmap(image);
                preview.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
                panel.addView(preview, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(115)));
            } else {
                panel.addView(text("Używana grafika domyślna", 10, MUTED, false));
            }
            String assetKey = item.optString("key");
            String fallbackEmoji = item.optString("emoji", "🥊");
            String currentLabel = item.optString("label", "");
            panel.addView(actionButton("Podmień grafikę", () -> chooseBrawlerAssetImage(assetKey, fallbackEmoji, currentLabel)));
            String existingImageData = item.optString("imageDataUrl", "");
            panel.addView(actionButton("Zmień emoji / etykietę", () ->
                    editBrawlerAssetLabel(assetKey, fallbackEmoji, currentLabel, existingImageData)));
            addCard(panel);
        }
    }

    private void loadBrawlerAssets(String brawlerId) {
        if (brawlerId == null || brawlerId.isEmpty()) return;
        io.execute(() -> {
            try {
                JSONObject data = api.get("/api/admin/brawlers?brawlerId=" + Uri.encode(brawlerId));
                runOnUiThread(() -> {
                    pageContent.removeAllViews();
                    renderAdminBrawlerAssets(data);
                });
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(this, "Nie udało się wczytać Brawlera: " + error.getMessage(), Toast.LENGTH_LONG).show());
            }
        });
    }

    private void chooseBrawlerAssetImage(String assetKey, String emoji, String label) {
        if (assetKey == null || assetKey.isEmpty()) return;
        pendingBrawlerAssetKey = assetKey;
        pendingBrawlerEmoji = emoji == null ? "" : emoji;
        pendingBrawlerLabel = label == null ? "" : label;
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            startActivityForResult(Intent.createChooser(intent, "Wybierz grafikę elementu Brawl Stars"), PICK_BRAWLER_ASSET_IMAGE);
        } catch (Exception error) {
            pendingBrawlerAssetKey = null;
            Toast.makeText(this, "Nie udało się otworzyć wyboru grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void editBrawlerAssetLabel(String assetKey, String emojiValue, String labelValue, String existingImageData) {
        EditText emoji = input("Emoji", InputType.TYPE_CLASS_TEXT);
        EditText label = input("Etykieta (dla hiperdoładowania)", InputType.TYPE_CLASS_TEXT);
        emoji.setText(emojiValue);
        label.setText(labelValue);
        LinearLayout form = vertical();
        form.addView(emoji);
        form.addView(label);
        new android.app.AlertDialog.Builder(this).setTitle("Etykieta i emoji")
                .setView(form).setNegativeButton("Anuluj", null)
                .setPositiveButton("Zapisz", (dialog, which) ->
                        saveBrawlerAsset(assetKey, emoji.getText().toString(), label.getText().toString(),
                                existingImageData == null || existingImageData.isEmpty() ? null : existingImageData))
                .show();
    }

    private void saveBrawlerAsset(String assetKey, String emoji, String label, String imageDataUrl) {
        if (assetKey == null || assetKey.isEmpty() || requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("assetKey", assetKey);
            body.put("emoji", emoji == null ? "" : emoji.trim());
            body.put("label", label == null ? "" : label.trim());
            if (imageDataUrl != null) body.put("imageDataUrl", imageDataUrl);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/brawlers", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano grafikę Brawlera.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-brawlers"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować zmian grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void renderAdminSiteAssets(JSONObject response) {
        pageContent.removeAllViews();
        addTextCard("Grafiki współdzielone przez aplikację BrawlDaily, np. logo i ikony BrawlCoins/XP. Możesz wgrać nowy plik z telefonu albo usunąć własną grafikę i wrócić do ustawienia domyślnego.", MUTED);
        JSONObject assets = response.optJSONObject("assets");
        String[] keys = {"brawlcoins", "xp", "logo", "hero_stars"};
        String[] labels = {"BrawlCoins", "XP", "Logo BrawlDaily", "Gwiazdy na ekranie startowym"};
        for (int i = 0; i < keys.length; i++) {
            String key = keys[i];
            String value = assets == null ? "" : assets.optString(key, "");
            LinearLayout panel = card();
            panel.addView(text(labels[i], 15, WHITE, true));
            panel.addView(text(value.isEmpty() || "null".equals(value) ? "Używana grafika domyślna" : "Własna grafika zapisana", 11, MUTED, false));
            panel.addView(actionButton("Wybierz grafikę z telefonu", () -> chooseSiteAssetImage(key)));
            if (!value.isEmpty() && !"null".equals(value)) {
                panel.addView(actionButton("Przywróć domyślną grafikę", () -> saveSiteAsset(key, null)));
            }
            addCard(panel);
        }
    }

    private void chooseSiteAssetImage(String key) {
        if (key == null || !key.matches("brawlcoins|xp|logo|hero_stars")) return;
        pendingSiteAssetKey = key;
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            startActivityForResult(Intent.createChooser(intent, "Wybierz grafikę dla " + key), PICK_SITE_ASSET_IMAGE);
        } catch (Exception error) {
            pendingSiteAssetKey = null;
            Toast.makeText(this, "Nie udało się otworzyć wyboru grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void saveSiteAsset(String key, String imageData) {
        if (key == null || !key.matches("brawlcoins|xp|logo|hero_stars") || requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("key", key);
            body.put("dataUrl", imageData == null ? JSONObject.NULL : imageData);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/site-assets", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, imageData == null ? "Przywrócono domyślną grafikę." : "Zapisano grafikę aplikacji.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-site-assets"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void renderAdminRewardAssets(JSONObject data) {
        pageContent.removeAllViews();
        addTextCard("Zarządzaj grafikami i etykietami przedmiotów wykorzystywanych przez program nagród. Pliki graficzne są zapisywane w obecnym magazynie danych BrawlDaily.", MUTED);
        addCard(actionButton("+ Dodaj grafikę nagrody", () -> showRewardAssetDialog(null)));
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("Brak zapisanych grafik nagród.", MUTED);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text(item.optString("emoji", "🎁") + "  " +
                    item.optString("display_name", item.optString("item_id")), 14, WHITE, true));
            String imageData = item.optString("image_data_url", "");
            panel.addView(text("ID: " + item.optString("item_id") + "  ·  " +
                    (imageData.isEmpty() ? "Brak grafiki" : "Grafika zapisana"), 10, MUTED, false));
            Bitmap imagePreview = decodeEditorImage(imageData);
            if (imagePreview != null) {
                ImageView preview = new ImageView(this);
                preview.setImageBitmap(imagePreview);
                preview.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
                panel.addView(preview, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(110)));
            }
            panel.addView(actionButton("Edytuj / podmień grafikę", () -> showRewardAssetDialog(item)));
            addCard(panel);
        }
    }

    private void showRewardAssetDialog(JSONObject item) {
        JSONObject source = item == null ? new JSONObject() : item;
        EditText itemId = input("Identyfikator nagrody", InputType.TYPE_CLASS_TEXT);
        EditText emoji = input("Emoji", InputType.TYPE_CLASS_TEXT);
        EditText label = input("Etykieta wyświetlana", InputType.TYPE_CLASS_TEXT);
        itemId.setText(source.optString("item_id", ""));
        emoji.setText(source.optString("emoji", "🎁"));
        label.setText(source.optString("display_name", ""));
        itemId.setEnabled(item == null);
        LinearLayout form = vertical();
        form.addView(itemId); form.addView(emoji); form.addView(label);
        new android.app.AlertDialog.Builder(this).setTitle(item == null ? "Nowa grafika nagrody" : "Edytuj grafikę nagrody")
                .setView(form).setNegativeButton("Anuluj", null)
                .setNeutralButton("Zapisz etykietę", (dialog, which) ->
                        saveRewardAsset(itemId.getText().toString(), emoji.getText().toString(),
                                label.getText().toString(), null))
                .setPositiveButton("Wybierz obraz", (dialog, which) -> {
                    String id = itemId.getText().toString().trim();
                    if (!id.matches("[a-z0-9_-]{1,100}")) {
                        Toast.makeText(this, "Identyfikator: tylko małe litery, cyfry, _ i -.", Toast.LENGTH_LONG).show();
                        return;
                    }
                    pendingRewardItemId = id;
                    pendingRewardEmoji = emoji.getText().toString().trim();
                    pendingRewardLabel = label.getText().toString().trim();
                    try {
                        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.setType("image/*");
                        startActivityForResult(Intent.createChooser(intent, "Wybierz grafikę nagrody"), PICK_REWARD_IMAGE);
                    } catch (Exception error) {
                        Toast.makeText(this, "Nie udało się otworzyć wyboru grafiki.", Toast.LENGTH_SHORT).show();
                    }
                }).show();
    }

    private void saveRewardAsset(String itemId, String emoji, String label, String imageData) {
        if (requestInProgress) return;
        if (itemId == null || !itemId.trim().matches("[a-z0-9_-]{1,100}") ||
                emoji == null || emoji.trim().isEmpty() || emoji.trim().length() > 16 ||
                label != null && label.trim().length() > 80) {
            Toast.makeText(this, "Sprawdź ID, emoji i etykietę.", Toast.LENGTH_LONG).show();
            return;
        }
        try {
            JSONObject body = new JSONObject();
            body.put("itemId", itemId.trim());
            body.put("emoji", emoji.trim());
            body.put("label", label == null ? "" : label.trim());
            if (imageData != null) body.put("dataUrl", imageData);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/reward-assets", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, imageData == null ? "Zapisano etykietę nagrody." : "Zapisano grafikę nagrody.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-reward-assets"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void renderAdminNavigation(JSONObject data) {
        pageContent.removeAllViews();
        addTextCard("Edytuj pozycje nawigacji widoczne w aplikacji i serwisie. Zmiany zapisują się w ustawieniach BrawlDaily.", MUTED);
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("API nie zwróciło pozycji nawigacji.", Color.rgb(255, 139, 139));
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text(item.optString("pl", item.optString("href")), 14, WHITE, true));
            panel.addView(text(item.optString("en") + "  ·  " + item.optString("icon") +
                    "  ·  " + item.optString("href"), 10, MUTED, false));
            panel.addView(text(item.optBoolean("visible", true) ? "Widoczna" : "Ukryta", 10,
                    item.optBoolean("visible", true) ? Color.rgb(134, 218, 172) : MUTED, true));
            panel.addView(actionButton("Edytuj pozycję", () -> showNavigationItemDialog(item)));
            addCard(panel);
        }
    }

    private void showNavigationItemDialog(JSONObject item) {
        EditText pl = input("Etykieta PL", InputType.TYPE_CLASS_TEXT);
        EditText en = input("Label EN", InputType.TYPE_CLASS_TEXT);
        EditText icon = input("Ikona z listy NAV_ICONS", InputType.TYPE_CLASS_TEXT);
        CheckBox visible = new CheckBox(this);
        visible.setText("Pozycja widoczna");
        visible.setTextColor(WHITE);
        visible.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        pl.setText(item.optString("pl", ""));
        en.setText(item.optString("en", ""));
        icon.setText(item.optString("icon", ""));
        visible.setChecked(item.optBoolean("visible", true));
        LinearLayout form = vertical();
        form.addView(text(item.optString("href"), 11, MUTED, true));
        form.addView(pl);
        form.addView(en);
        form.addView(icon);
        form.addView(visible);
        new android.app.AlertDialog.Builder(this).setTitle("Edytuj nawigację")
                .setView(form).setNegativeButton("Anuluj", null)
                .setPositiveButton("Zapisz", (dialog, which) -> saveNavigationItem(
                        item.optString("href"), pl.getText().toString(), en.getText().toString(),
                        icon.getText().toString(), visible.isChecked()))
                .show();
    }

    private void saveNavigationItem(String href, String pl, String en, String icon, boolean visible) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("href", href);
            body.put("pl", pl.trim());
            body.put("en", en.trim());
            body.put("icon", icon.trim());
            body.put("visible", visible);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/nav-config", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano nawigację.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-navigation"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować ustawień nawigacji.", Toast.LENGTH_SHORT).show();
        }
    }

    private void showSeasonAssetUploadDialog() {
        EditText name = input("Nazwa grafiki", InputType.TYPE_CLASS_TEXT);
        new android.app.AlertDialog.Builder(this).setTitle("Dodaj grafikę sezonową")
                .setMessage("Obraz zostanie automatycznie przekonwertowany do WebP i sprawdzony pod kątem limitu wielkości.")
                .setView(name).setNegativeButton("Anuluj", null)
                .setPositiveButton("Wybierz obraz", (dialog, which) -> {
                    String value = name.getText().toString().trim();
                    if (value.isEmpty() || value.length() > 80) {
                        Toast.makeText(this, "Nazwa grafiki musi mieć od 1 do 80 znaków.", Toast.LENGTH_LONG).show();
                        return;
                    }
                    pendingSeasonAssetName = value;
                    try {
                        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.setType("image/*");
                        startActivityForResult(Intent.createChooser(intent, "Wybierz grafikę sezonową"), PICK_SEASON_ASSET_IMAGE);
                    } catch (Exception error) {
                        pendingSeasonAssetName = null;
                        Toast.makeText(this, "Nie udało się otworzyć wyboru grafiki.", Toast.LENGTH_SHORT).show();
                    }
                }).show();
    }

    private void saveSeasonAssetImage(String name, String webpDataUrl) {
        if (name == null || name.trim().isEmpty() || requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "save_asset");
            body.put("name", name.trim());
            body.put("imageUrl", webpDataUrl);
            requestInProgress = true;
            setStatus("Zapisywanie grafiki sezonowej…");
            io.execute(() -> {
                try {
                    api.post("/api/admin/seasons/features", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano grafikę sezonową w formacie WebP.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-season-content"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void renderAdminSeasonContent(JSONObject data) {
        pageContent.removeAllViews();
        addTextCard("Zarządzaj zadaniami, kosmetykami i przyznawaniem nagród sezonowych. Ograniczenia kategorii, XP, terminów i kosmetyków weryfikuje serwer.", MUTED);
        LinearLayout actions = card();
        actions.addView(actionButton("+ Dodaj zadanie sezonowe", () -> showSeasonTaskDialog(null)));
        actions.addView(actionButton("+ Dodaj kosmetyk", () -> showSeasonCosmeticDialog(null)));
        actions.addView(actionButton("+ Dodaj grafikę WebP", this::showSeasonAssetUploadDialog));
        actions.addView(actionButton("Przyznaj nagrodę użytkownikowi", this::showSeasonGrantDialog));
        addCard(actions);

        JSONArray tasks = data.optJSONArray("tasks");
        TextView taskHeading = text("Zadania sezonowe", 18, ACCENT, true);
        taskHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(taskHeading);
        if (tasks == null || tasks.length() == 0) addTextCard("Brak zdefiniowanych zadań.", MUTED);
        else for (int i = 0; i < tasks.length(); i++) {
            JSONObject task = tasks.optJSONObject(i);
            if (task == null) continue;
            LinearLayout panel = card();
            panel.addView(text(task.optString("title", task.optString("id")), 14, WHITE, true));
            panel.addView(text(task.optString("category") + " · +" + task.optString("xp_reward") +
                    " XP · " + task.optString("difficulty"), 11, ACCENT, true));
            panel.addView(text(task.optString("description", ""), 11, MUTED, false));
            panel.addView(text(task.optString("source_type") + " · cel: " + task.optString("target_count") +
                    " · " + (task.optBoolean("active") ? "Aktywne" : "Wyłączone"), 10, MUTED, false));
            panel.addView(actionButton("Edytuj zadanie", () -> showSeasonTaskDialog(task)));
            if (task.optBoolean("active")) panel.addView(actionButton("Wyłącz zadanie", () -> deactivateSeasonTask(task.optString("id"))));
            addCard(panel);
        }

        JSONArray cosmetics = data.optJSONArray("cosmetics");
        TextView cosmeticHeading = text("Kosmetyki sezonowe", 18, ACCENT, true);
        cosmeticHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(cosmeticHeading);
        if (cosmetics == null || cosmetics.length() == 0) addTextCard("Brak zdefiniowanych kosmetyków.", MUTED);
        else for (int i = 0; i < cosmetics.length(); i++) {
            JSONObject cosmetic = cosmetics.optJSONObject(i);
            if (cosmetic == null) continue;
            LinearLayout panel = card();
            panel.addView(text(cosmetic.optString("name", cosmetic.optString("id")), 14, WHITE, true));
            panel.addView(text(cosmetic.optString("category") + " · " + cosmetic.optString("rarity"), 11, ACCENT, true));
            panel.addView(text(cosmetic.optString("description", ""), 11, MUTED, false));
            panel.addView(text("Sezon: " + cosmetic.optString("season_id", "Wspólny") +
                    " · " + (cosmetic.optBoolean("active") ? "Aktywny" : "Wyłączony") +
                    " · " + (cosmetic.optBoolean("visible") ? "Widoczny" : "Ukryty") +
                    " · " + (cosmetic.optBoolean("equippable") ? "Można założyć" : "Tylko podgląd"), 10, MUTED, false));
            panel.addView(actionButton("Edytuj kosmetyk", () -> showSeasonCosmeticDialog(cosmetic)));
            addCard(panel);
        }

        JSONArray assets = data.optJSONArray("assets");
        TextView assetHeading = text("Zapisane grafiki sezonowe", 18, ACCENT, true);
        assetHeading.setPadding(0, dp(14), 0, dp(8));
        addCard(assetHeading);
        if (assets == null || assets.length() == 0) addTextCard("Brak zapisanych grafik sezonowych.", MUTED);
        else for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.optJSONObject(i);
            if (asset == null) continue;
            LinearLayout panel = card();
            panel.addView(text(asset.optString("name", "Grafika"), 13, WHITE, true));
            panel.addView(text(asset.optString("id"), 10, MUTED, false));
            panel.addView(actionButton("Usuń grafikę", () -> deleteSeasonAsset(asset.optString("id"))));
            addCard(panel);
        }
    }

    private void showSeasonTaskDialog(JSONObject existing) {
        JSONObject item = existing == null ? new JSONObject() : existing;
        LinearLayout form = vertical();
        EditText seasonId = input("Id sezonu, np. season-2027-01", InputType.TYPE_CLASS_TEXT);
        EditText category = input("daily / weekly / seasonal / special", InputType.TYPE_CLASS_TEXT);
        EditText title = input("Tytuł zadania", InputType.TYPE_CLASS_TEXT);
        EditText description = input("Opis", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        description.setSingleLine(false);
        description.setMinLines(2);
        EditText source = input("mission_claims / login_days / daily_bonus / market_purchases / achievement_claims / battle_count / market_visit / inventory_visit", InputType.TYPE_CLASS_TEXT);
        EditText difficulty = input("easy / normal / hard / expert", InputType.TYPE_CLASS_TEXT);
        EditText xp = input("Nagroda XP", InputType.TYPE_CLASS_NUMBER);
        EditText target = input("Wymagana liczba", InputType.TYPE_CLASS_NUMBER);
        EditText start = input("YYYY-MM-DDTHH:mm", InputType.TYPE_CLASS_DATETIME);
        EditText end = input("YYYY-MM-DDTHH:mm", InputType.TYPE_CLASS_DATETIME);
        EditText imageUrl = input("HTTPS adres grafiki (opcjonalnie)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        CheckBox active = new CheckBox(this);
        active.setText("Zadanie aktywne");
        active.setTextColor(WHITE);
        active.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        active.setChecked(item.optBoolean("active", true));

        seasonId.setText(item.optString("season_id", ""));
        category.setText(item.optString("category", "daily"));
        title.setText(item.optString("title", ""));
        description.setText(item.optString("description", ""));
        source.setText(item.optString("source_type", "mission_claims"));
        difficulty.setText(item.optString("difficulty", "normal"));
        xp.setText(item.optString("xp_reward", "10"));
        target.setText(item.optString("target_count", "1"));
        String startsAt = item.optString("starts_at", "");
        String endsAt = item.optString("ends_at", "");
        start.setText(startsAt.length() >= 16 ? startsAt.substring(0, 16) : startsAt);
        end.setText(endsAt.length() >= 16 ? endsAt.substring(0, 16) : endsAt);
        imageUrl.setText(item.optString("image_url", ""));

        form.addView(seasonId); form.addView(category); form.addView(title); form.addView(description);
        form.addView(source); form.addView(difficulty); form.addView(xp); form.addView(target);
        form.addView(start); form.addView(end); form.addView(imageUrl); form.addView(active);
        new android.app.AlertDialog.Builder(this).setTitle(existing == null ? "Nowe zadanie" : "Edytuj zadanie")
                .setView(form).setNegativeButton("Anuluj", null)
                .setPositiveButton("Zapisz", (dialog, which) -> saveSeasonTask(
                        item.optString("id", ""), seasonId.getText().toString(), category.getText().toString(),
                        title.getText().toString(), description.getText().toString(), source.getText().toString(),
                        difficulty.getText().toString(), xp.getText().toString(), target.getText().toString(),
                        start.getText().toString(), end.getText().toString(), imageUrl.getText().toString(), active.isChecked()))
                .show();
    }

    private void saveSeasonTask(String id, String seasonId, String category, String title, String description,
                                String source, String difficulty, String xp, String target,
                                String startsAt, String endsAt, String imageUrl, boolean active) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "save_task");
            if (id != null && !id.isEmpty()) body.put("id", id);
            body.put("seasonId", seasonId.trim());
            body.put("category", category.trim().toLowerCase());
            body.put("title", title.trim());
            body.put("description", description.trim());
            body.put("sourceType", source.trim().toLowerCase());
            body.put("difficulty", difficulty.trim().toLowerCase());
            body.put("xpReward", Integer.parseInt(xp.trim()));
            body.put("targetCount", Integer.parseInt(target.trim()));
            body.put("startsAt", startsAt.trim());
            body.put("endsAt", endsAt.trim());
            body.put("imageUrl", imageUrl.trim().isEmpty() ? JSONObject.NULL : imageUrl.trim());
            body.put("active", active);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/seasons/features", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano zadanie sezonowe.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-season-content"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (Exception error) {
            Toast.makeText(this, "Sprawdź daty, XP i liczbę wymaganych działań.", Toast.LENGTH_LONG).show();
        }
    }

    private void deactivateSeasonTask(String id) {
        if (requestInProgress || id == null || id.isEmpty()) return;
        new android.app.AlertDialog.Builder(this).setTitle("Wyłączyć zadanie?")
                .setMessage("Zadanie nie będzie już dostępne dla użytkowników. Historia postępów zostanie zachowana.")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Wyłącz", (dialog, which) -> {
                    requestInProgress = true;
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("action", "delete_task");
                            body.put("id", id);
                            api.post("/api/admin/seasons/features", body);
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Wyłączono zadanie.", Toast.LENGTH_SHORT).show();
                                loadModule(findModule("admin-season-content"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void showSeasonCosmeticDialog(JSONObject existing) {
        JSONObject item = existing == null ? new JSONObject() : existing;
        LinearLayout form = vertical();
        EditText name = input("Nazwa kosmetyku", InputType.TYPE_CLASS_TEXT);
        EditText description = input("Opis", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        description.setSingleLine(false);
        description.setMinLines(2);
        EditText season = input("Id sezonu albo puste dla wspólnego", InputType.TYPE_CLASS_TEXT);
        EditText category = input("badge / avatar_frame / profile_theme / ui_theme / visual_effect / title / decoration / profile_icon / cosmetic_set", InputType.TYPE_CLASS_TEXT);
        EditText rarity = input("common / rare / epic / legendary / exclusive", InputType.TYPE_CLASS_TEXT);
        EditText imageUrl = input("HTTPS adres grafiki (opcjonalnie)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        CheckBox active = new CheckBox(this); active.setText("Aktywny"); active.setTextColor(WHITE);
        CheckBox visible = new CheckBox(this); visible.setText("Widoczny"); visible.setTextColor(WHITE);
        CheckBox equippable = new CheckBox(this); equippable.setText("Możliwy do założenia"); equippable.setTextColor(WHITE);
        active.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        visible.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        equippable.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        name.setText(item.optString("name", ""));
        description.setText(item.optString("description", ""));
        season.setText(item.optString("season_id", ""));
        category.setText(item.optString("category", "badge"));
        rarity.setText(item.optString("rarity", "rare"));
        imageUrl.setText(item.optString("image_url", ""));
        active.setChecked(item.optBoolean("active", true));
        visible.setChecked(item.optBoolean("visible", true));
        equippable.setChecked(item.optBoolean("equippable", true));
        form.addView(name); form.addView(description); form.addView(season); form.addView(category);
        form.addView(rarity); form.addView(imageUrl); form.addView(active); form.addView(visible); form.addView(equippable);
        new android.app.AlertDialog.Builder(this).setTitle(existing == null ? "Nowy kosmetyk" : "Edytuj kosmetyk")
                .setView(form).setNegativeButton("Anuluj", null)
                .setPositiveButton("Zapisz", (dialog, which) -> saveSeasonCosmetic(
                        item.optString("id", ""), name.getText().toString(), description.getText().toString(),
                        season.getText().toString(), category.getText().toString(), rarity.getText().toString(),
                        imageUrl.getText().toString(), active.isChecked(), visible.isChecked(), equippable.isChecked()))
                .show();
    }

    private void saveSeasonCosmetic(String id, String name, String description, String seasonId,
                                    String category, String rarity, String imageUrl,
                                    boolean active, boolean visible, boolean equippable) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "save_cosmetic");
            if (id != null && !id.isEmpty()) body.put("id", id);
            body.put("name", name.trim());
            body.put("description", description.trim());
            body.put("seasonId", seasonId.trim().isEmpty() ? JSONObject.NULL : seasonId.trim());
            body.put("category", category.trim().toLowerCase());
            body.put("rarity", rarity.trim().toLowerCase());
            body.put("imageUrl", imageUrl.trim().isEmpty() ? JSONObject.NULL : imageUrl.trim());
            body.put("active", active);
            body.put("visible", visible);
            body.put("equippable", equippable);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/seasons/features", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano kosmetyk sezonowy.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-season-content"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować kosmetyku.", Toast.LENGTH_LONG).show();
        }
    }

    private void showSeasonGrantDialog() {
        LinearLayout form = vertical();
        EditText username = input("Nazwa użytkownika BrawlDaily", InputType.TYPE_CLASS_TEXT);
        EditText kind = input("brawlcoins / season_xp / cosmetic", InputType.TYPE_CLASS_TEXT);
        EditText amount = input("Liczba BC albo XP", InputType.TYPE_CLASS_NUMBER);
        EditText seasonId = input("Id sezonu (wymagany dla XP/kosmetyku)", InputType.TYPE_CLASS_TEXT);
        EditText cosmeticId = input("Id kosmetyku (dla kind=cosmetic)", InputType.TYPE_CLASS_TEXT);
        form.addView(username); form.addView(kind); form.addView(amount); form.addView(seasonId); form.addView(cosmeticId);
        new android.app.AlertDialog.Builder(this).setTitle("Przyznaj nagrodę użytkownikowi")
                .setView(form).setNegativeButton("Anuluj", null)
                .setPositiveButton("Przyznaj", (dialog, which) -> {
                    try {
                        JSONObject body = new JSONObject();
                        body.put("action", "grant_user");
                        body.put("username", username.getText().toString().trim());
                        body.put("kind", kind.getText().toString().trim().toLowerCase());
                        if (!amount.getText().toString().trim().isEmpty()) body.put("amount", Integer.parseInt(amount.getText().toString().trim()));
                        body.put("seasonId", seasonId.getText().toString().trim());
                        body.put("cosmeticId", cosmeticId.getText().toString().trim());
                        if (requestInProgress) return;
                        requestInProgress = true;
                        io.execute(() -> {
                            try {
                                api.post("/api/admin/seasons/features", body);
                                runOnUiThread(() -> {
                                    requestInProgress = false;
                                    Toast.makeText(this, "Przyznano nagrodę użytkownikowi.", Toast.LENGTH_SHORT).show();
                                    loadModule(findModule("admin-season-content"));
                                });
                            } catch (Exception error) {
                                runOnUiThread(() -> {
                                    requestInProgress = false;
                                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                                });
                            }
                        });
                    } catch (Exception error) {
                        Toast.makeText(this, "Sprawdź ilość BC/XP.", Toast.LENGTH_LONG).show();
                    }
                }).show();
    }

    private void deleteSeasonAsset(String id) {
        if (requestInProgress || id == null || id.isEmpty()) return;
        new android.app.AlertDialog.Builder(this).setTitle("Usunąć grafikę sezonową?")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Usuń", (dialog, which) -> {
                    requestInProgress = true;
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("action", "delete_asset");
                            body.put("id", id);
                            api.post("/api/admin/seasons/features", body);
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Usunięto grafikę.", Toast.LENGTH_SHORT).show();
                                loadModule(findModule("admin-season-content"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void renderAdminRewards(JSONObject data) {
        pageContent.removeAllViews();
        addTextCard("Pełna konfiguracja programu nagród BrawlDaily. Edytujesz strukturę JSON walidowaną przez serwer. Przed zapisem sprawdź nazwy pól i odwołania do przedmiotów Marketu.", MUTED);
        LinearLayout testPanel = card();
        testPanel.addView(text("Testowanie losowania", 16, ACCENT, true));
        testPanel.addView(text("Test zwraca podgląd losowej nagrody, ale nie przyznaje jej na koncie ani nie zmienia portfela.", 11, MUTED, false));
        testPanel.addView(actionButton("Test Dropa", () -> testAdminReward("drop")));
        testPanel.addView(actionButton("Test Boxa", () -> testAdminReward("box")));
        addCard(testPanel);
        JSONObject config = data.optJSONObject("config");
        if (config == null) {
            addTextCard("Serwer nie zwrócił konfiguracji nagród.", Color.rgb(255, 139, 139));
            return;
        }
        EditText editor = input("Konfiguracja JSON", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        editor.setSingleLine(false);
        editor.setMinLines(18);
        try {
            editor.setText(config.toString(2));
        } catch (JSONException error) {
            editor.setText(config.toString());
        }
        LinearLayout panel = card();
        panel.addView(text("Edytor konfiguracji JSON", 16, ACCENT, true));
        panel.addView(editor, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(520)));
        panel.addView(actionButton("Zapisz konfigurację programu nagród", () -> saveAdminRewards(editor.getText().toString())),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
        addCard(panel);
    }

    private void testAdminReward(String kind) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("kind", kind);
                JSONObject result = api.post("/api/admin/rewards/test", body);
                JSONArray rewards = result.optJSONArray("rewards");
                String preview = rewards == null ? result.toString() : rewards.toString(2);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    new android.app.AlertDialog.Builder(this)
                            .setTitle("Podgląd testu: " + ("drop".equals(kind) ? "Drop" : "Box"))
                            .setMessage(preview)
                            .setPositiveButton("OK", null)
                            .show();
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Test nagrody nie powiódł się: " + error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void saveAdminRewards(String json) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("config", new JSONObject(json));
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/rewards", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano konfigurację programu nagród.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-rewards"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nieprawidłowy JSON. Popraw składnię przed zapisem.", Toast.LENGTH_LONG).show();
        }
    }

    private void renderSeasonAdmin(JSONObject data) {
        adminSeasonsCache = data == null ? new JSONObject() : data;
        pageContent.removeAllViews();
        addTextCard("Panel sezonów. Zarządzaj sezonami, publikacją, pauzą i zawartością poziomów. Zmiany są sprawdzane przez API administratora.", MUTED);
        addCard(actionButton("+ Utwórz nowy sezon", this::showCreateSeasonDialog));
        JSONArray seasons = data.optJSONArray("seasons");
        JSONArray levels = data.optJSONArray("levels");
        if (seasons == null || seasons.length() == 0) {
            addTextCard("Brak zdefiniowanych sezonów.", MUTED);
            return;
        }
        if (selectedAdminSeasonId.isEmpty()) selectedAdminSeasonId = seasons.optJSONObject(0).optString("id");
        JSONObject selected = null;
        for (int i = 0; i < seasons.length(); i++) {
            JSONObject season = seasons.optJSONObject(i);
            if (season == null) continue;
            String id = season.optString("id");
            if (id.equals(selectedAdminSeasonId)) selected = season;
            LinearLayout panel = card();
            panel.addView(text(season.optString("name", id), 15, WHITE, true));
            panel.addView(text(id + "  ·  " + season.optString("starts_at") + " → " + season.optString("ends_at"), 10, MUTED, false));
            panel.addView(text("Poziomy: " + season.optString("level_count") + "  ·  Premium: " +
                    season.optString("premium_price") + " BC  ·  Publikacja: " +
                    (season.optBoolean("published") ? "opublikowany" : "szkic") + "  ·  " +
                    (season.optBoolean("paused") ? "wstrzymany" : "aktywny"), 11, ACCENT, true));
            if (id.equals(selectedAdminSeasonId)) {
                panel.addView(text("Wybrany sezon", 10, Color.rgb(134, 218, 172), true));
            } else {
                panel.addView(actionButton("Wybierz sezon", () -> {
                    selectedAdminSeasonId = id;
                    renderSeasonAdmin(adminSeasonsCache);
                }));
            }
            panel.addView(actionButton(season.optBoolean("published") ? "Cofnij publikację" : "Opublikuj sezon",
                    () -> updateAdminSeasonPublication(id, !season.optBoolean("published"))));
            panel.addView(actionButton(season.optBoolean("paused") ? "Wznów sezon" : "Wstrzymaj sezon",
                    () -> updateAdminSeasonPause(id, !season.optBoolean("paused"))));
            panel.addView(actionButton("Utwórz kopię na inny miesiąc", () -> showDuplicateSeasonDialog(id)));
            addCard(panel);
        }

        if (selected != null) {
            TextView title = text("Poziomy sezonu: " + selected.optString("name"), 18, ACCENT, true);
            title.setPadding(0, dp(16), 0, dp(8));
            addCard(title);
            if (levels != null) {
                for (int i = 0; i < levels.length(); i++) {
                    JSONObject level = levels.optJSONObject(i);
                    if (level == null || !selectedAdminSeasonId.equals(level.optString("season_id"))) continue;
                    int number = level.optInt("level");
                    LinearLayout panel = card();
                    panel.addView(text("Poziom " + number + " · " + level.optString("xp_required") + " XP", 14, WHITE, true));
                    panel.addView(text("Darmowa: " + compactReward(level.optJSONObject("free_reward")), 10, MUTED, false));
                    panel.addView(text("Premium: " + compactReward(level.optJSONObject("premium_reward")), 10, ACCENT, false));
                    panel.addView(actionButton("Edytuj darmową nagrodę", () ->
                            showSeasonLevelDialog(selectedAdminSeasonId, number, "free", level)));
                    panel.addView(actionButton("Edytuj nagrodę Premium", () ->
                            showSeasonLevelDialog(selectedAdminSeasonId, number, "premium", level)));
                    panel.addView(actionButton("Przesuń nagrody w górę", () ->
                            swapSeasonLevelRewards(selectedAdminSeasonId, number, "up")));
                    panel.addView(actionButton("Przesuń nagrody w dół", () ->
                            swapSeasonLevelRewards(selectedAdminSeasonId, number, "down")));
                    addCard(panel);
                }
            }
        }
        JSONObject economy = data.optJSONObject("economy");
        if (economy != null) {
            TextView title = text("Kontrola ekonomii sezonu", 17, ACCENT, true);
            title.setPadding(0, dp(14), 0, dp(6));
            addCard(title);
            addTextCard("Cena Premium: " + economy.optString("premium_price") + " BC  ·  Wartość BC w darmowej ścieżce: " +
                    economy.optString("free_brawlcoins") + "  ·  W Premium: " + economy.optString("premium_brawlcoins") +
                    "  ·  Zwrot Premium: " + economy.optString("premium_return_percent") + "%", MUTED);
            JSONArray warnings = economy.optJSONArray("warnings");
            if (warnings != null) for (int i = 0; i < warnings.length(); i++)
                addTextCard("Ostrzeżenie: " + warnings.optString(i), Color.rgb(255, 190, 110));
        }
    }

    private String compactReward(JSONObject reward) {
        if (reward == null) return "Brak";
        String value = reward.optString("name", reward.optString("type", "Nagroda"));
        if ("brawlcoins".equals(reward.optString("type"))) value += " · " + reward.optString("amount", "0") + " BC";
        return value;
    }

    private void updateAdminSeasonPublication(String id, boolean published) {
        adminSeasonAction("publish", id, "published", published);
    }

    private void updateAdminSeasonPause(String id, boolean paused) {
        adminSeasonAction("pause", id, "paused", paused);
    }

    private void adminSeasonAction(String action, String id, String key, boolean value) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", action);
            body.put("id", id);
            body.put(key, value);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/seasons", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zaktualizowano sezon.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-seasons"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            setStatus("Nie udało się przygotować zmiany sezonu.");
        }
    }

    private void swapSeasonLevelRewards(String id, int level, String direction) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "swap_level_rewards");
            body.put("id", id);
            body.put("level", level);
            body.put("direction", direction);
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/seasons", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zmieniono kolejność nagród.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-seasons"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            setStatus("Nie udało się przygotować zmiany nagrody.");
        }
    }

    private void showSeasonLevelDialog(String seasonId, int level, String track, JSONObject row) {
        JSONObject reward = row.optJSONObject("premium".equals(track) ? "premium_reward" : "free_reward");
        EditText xp = input("XP wymagane do poziomu", InputType.TYPE_CLASS_NUMBER);
        xp.setText(row.optString("xp_required", "0"));
        EditText rewardJson = input("Obiekt nagrody JSON", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        rewardJson.setSingleLine(false);
        rewardJson.setMinLines(8);
        try { rewardJson.setText(reward == null ? "{}" : reward.toString(2)); }
        catch (JSONException error) { rewardJson.setText(reward == null ? "{}" : reward.toString()); }
        LinearLayout form = vertical();
        form.addView(text("Poziom " + level + " · " + ("premium".equals(track) ? "Premium" : "Darmowa"), 16, ACCENT, true));
        form.addView(text("Wymagany XP", 11, MUTED, true));
        form.addView(xp);
        form.addView(text("Nagroda jako JSON", 11, MUTED, true));
        form.addView(rewardJson, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(320)));
        new android.app.AlertDialog.Builder(this)
                .setTitle("Edytuj nagrodę poziomu")
                .setView(form)
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Zapisz", (dialog, which) ->
                        saveSeasonLevel(seasonId, level, track, xp.getText().toString(), rewardJson.getText().toString()))
                .show();
    }

    private void saveSeasonLevel(String seasonId, int level, String track, String xpValue, String rewardValue) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "update_level");
            body.put("id", seasonId);
            body.put("level", level);
            body.put("track", track);
            body.put("xp_required", Integer.parseInt(xpValue.trim()));
            body.put("reward", new JSONObject(rewardValue));
            requestInProgress = true;
            io.execute(() -> {
                try {
                    api.post("/api/admin/seasons", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano nagrodę sezonową.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-seasons"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (Exception error) {
            Toast.makeText(this, "Nieprawidłowa wartość XP lub JSON nagrody: " + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void showCreateSeasonDialog() {
        EditText month = input("YYYY-MM", InputType.TYPE_CLASS_TEXT);
        month.setText("2027-01");
        EditText name = input("Nazwa sezonu", InputType.TYPE_CLASS_TEXT);
        EditText subtitle = input("Podtytuł", InputType.TYPE_CLASS_TEXT);
        EditText theme = input("Motyw", InputType.TYPE_CLASS_TEXT);
        theme.setText("neon-frontier");
        EditText accent = input("#8b5cf6", InputType.TYPE_CLASS_TEXT);
        accent.setText("#8b5cf6");
        EditText start = input("Data rozpoczęcia ISO", InputType.TYPE_CLASS_TEXT);
        start.setText("2027-01-01T00:00:00+01:00");
        EditText end = input("Data zakończenia ISO", InputType.TYPE_CLASS_TEXT);
        end.setText("2027-02-01T00:00:00+01:00");
        EditText price = input("Cena Premium BC", InputType.TYPE_CLASS_NUMBER);
        price.setText("2100");
        EditText count = input("Liczba poziomów", InputType.TYPE_CLASS_NUMBER);
        count.setText("35");
        LinearLayout form = vertical();
        form.addView(month); form.addView(name); form.addView(subtitle); form.addView(theme); form.addView(accent);
        form.addView(start); form.addView(end); form.addView(price); form.addView(count);
        new android.app.AlertDialog.Builder(this).setTitle("Utwórz sezon").setView(form)
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Utwórz szkic", (dialog, which) ->
                        createAdminSeason(month.getText().toString(), name.getText().toString(),
                                subtitle.getText().toString(), theme.getText().toString(), accent.getText().toString(),
                                start.getText().toString(), end.getText().toString(), price.getText().toString(),
                                count.getText().toString())).show();
    }

    private void createAdminSeason(String month, String name, String subtitle, String theme, String accent,
                                   String start, String end, String price, String count) {
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("action", "create");
            body.put("month", month.trim());
            body.put("name", name.trim());
            body.put("subtitle", subtitle.trim());
            body.put("theme", theme.trim());
            body.put("accent", accent.trim());
            body.put("starts_at", start.trim());
            body.put("ends_at", end.trim());
            body.put("premium_price", Integer.parseInt(price.trim()));
            body.put("level_count", Integer.parseInt(count.trim()));
            requestInProgress = true;
            io.execute(() -> {
                try {
                    JSONObject result = api.post("/api/admin/seasons", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        selectedAdminSeasonId = result.optString("id");
                        Toast.makeText(this, "Utworzono szkic sezonu.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-seasons"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (Exception error) {
            Toast.makeText(this, "Sprawdź daty, cenę i liczbę poziomów.", Toast.LENGTH_LONG).show();
        }
    }

    private void showDuplicateSeasonDialog(String sourceId) {
        EditText month = input("Miesiąc docelowy YYYY-MM", InputType.TYPE_CLASS_TEXT);
        month.setText("2027-02");
        new android.app.AlertDialog.Builder(this)
                .setTitle("Duplikuj sezon")
                .setMessage("Zostanie utworzony nowy szkic z kopiami poziomów, nagród, zadań i kosmetyków.")
                .setView(month)
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Utwórz kopię", (dialog, which) -> {
                    try {
                        JSONObject body = new JSONObject();
                        body.put("action", "duplicate");
                        body.put("id", sourceId);
                        body.put("month", month.getText().toString().trim());
                        requestInProgress = true;
                        io.execute(() -> {
                            try {
                                api.post("/api/admin/seasons", body);
                                runOnUiThread(() -> {
                                    requestInProgress = false;
                                    Toast.makeText(this, "Utworzono kopię sezonu.", Toast.LENGTH_SHORT).show();
                                    loadModule(findModule("admin-seasons"));
                                });
                            } catch (Exception error) {
                                runOnUiThread(() -> {
                                    requestInProgress = false;
                                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                                });
                            }
                        });
                    } catch (JSONException error) {
                        Toast.makeText(this, "Nieprawidłowy miesiąc.", Toast.LENGTH_SHORT).show();
                    }
                }).show();
    }

    private void renderTesters(JSONObject data) {
        pageContent.removeAllViews();
        addTextCard("Zarządzanie dostępem do wersji testowej BrawlDaily. Nowe konto testowe otrzymuje jednorazowe hasło tymczasowe.", MUTED);
        LinearLayout form = card();
        form.addView(text("Przypisz konto testera", 16, ACCENT, true));
        EditText name = input("Imię / nazwa wyświetlana", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        EditText email = input("Adres Gmail", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        form.addView(text("Nazwa", 11, MUTED, true));
        form.addView(name);
        form.addView(text("Adres Gmail", 11, MUTED, true));
        form.addView(email);
        form.addView(actionButton("Utwórz / przypisz testera", () ->
                createTesterAccount(email.getText().toString().trim(), name.getText().toString().trim())));
        addCard(form);

        TextView heading = text("Aktywni testerzy", 17, ACCENT, true);
        heading.setPadding(0, dp(14), 0, dp(8));
        addCard(heading);
        JSONArray testers = data.optJSONArray("testers");
        if (testers == null || testers.length() == 0) {
            addTextCard("Nie przypisano jeszcze żadnych testerów.", MUTED);
            return;
        }
        for (int i = 0; i < testers.length(); i++) {
            JSONObject tester = testers.optJSONObject(i);
            if (tester == null) continue;
            String userId = tester.optString("user_id");
            LinearLayout panel = card();
            panel.addView(text(tester.optString("name", "Tester"), 14, WHITE, true));
            panel.addView(text(tester.optString("email"), 11, MUTED, false));
            panel.addView(text(tester.optBoolean("must_change_password") ?
                    "Wymagana zmiana hasła tymczasowego" : "Konto przypisane", 10, ACCENT, true));
            panel.addView(actionButton("Odbierz dostęp testowy", () -> removeTesterAccount(userId)));
            addCard(panel);
        }
    }

    private void createTesterAccount(String email, String name) {
        if (requestInProgress) return;
        if (email.isEmpty() || name.isEmpty()) {
            Toast.makeText(this, "Uzupełnij nazwę i adres Gmail.", Toast.LENGTH_SHORT).show();
            return;
        }
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("email", email);
                body.put("name", name);
                JSONObject result = api.post("/api/admin/testers", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    String temporary = result.optString("temporaryPassword", "");
                    if (!temporary.isEmpty()) {
                        new android.app.AlertDialog.Builder(this)
                                .setTitle("Konto testowe utworzone")
                                .setMessage("Jednorazowe hasło tymczasowe dla " + result.optString("email", email) + ":\n\n" + temporary +
                                        "\n\nSkopiuj i przekaż je testerowi. To hasło nie będzie ponownie wyświetlone.")
                                .setPositiveButton("Kopiuj hasło", (dialog, which) -> {
                                    android.content.ClipboardManager clipboard =
                                            (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                                    clipboard.setPrimaryClip(android.content.ClipData.newPlainText("BrawlDaily temporary password", temporary));
                                    Toast.makeText(this, "Hasło skopiowane.", Toast.LENGTH_SHORT).show();
                                })
                                .setNegativeButton("Zamknij", null)
                                .show();
                    } else {
                        Toast.makeText(this, "Przypisano istniejące konto testera.", Toast.LENGTH_LONG).show();
                    }
                    loadModule(findModule("admin-testers"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void removeTesterAccount(String userId) {
        if (requestInProgress || userId == null || userId.isEmpty()) return;
        new android.app.AlertDialog.Builder(this)
                .setTitle("Odebrać dostęp testowy?")
                .setMessage("Konto pozostanie w bazie, ale zostanie usunięte z listy testerów.")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Odbierz dostęp", (dialog, which) -> {
                    requestInProgress = true;
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("userId", userId);
                            api.delete("/api/admin/testers", body);
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Odebrano dostęp testowy.", Toast.LENGTH_SHORT).show();
                                loadModule(findModule("admin-testers"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void renderScreenLock(JSONObject response) {
        pageContent.removeAllViews();
        JSONObject config = response.optJSONObject("config");
        if (config == null) config = new JSONObject();
        pendingScreenLockImageDataUri = config.optString("image_data_url",
                config.optString("imageDataUrl", ""));
        if (pendingScreenLockImageDataUri.isEmpty()) pendingScreenLockImageDataUri = null;

        addTextCard("Blokada jest wyświetlana wyłącznie kontom oznaczonym jako testerzy. Zwykli użytkownicy nie zobaczą tej planszy.", MUTED);
        LinearLayout panel = card();
        panel.addView(text("Ustawienia blokady", 17, ACCENT, true));

        screenLockEnabledCheck = new CheckBox(this);
        screenLockEnabledCheck.setText("Włącz blokadę dla testerów");
        screenLockEnabledCheck.setTextColor(WHITE);
        screenLockEnabledCheck.setTextSize(14);
        screenLockEnabledCheck.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        screenLockEnabledCheck.setChecked(config.optBoolean("enabled"));
        panel.addView(screenLockEnabledCheck);

        screenLockHeadingInput = input("Wrócimy wkrótce", InputType.TYPE_CLASS_TEXT);
        screenLockHeadingInput.setText(config.optString("heading", "Wrócimy wkrótce"));
        screenLockMessageInput = input("Treść komunikatu", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        screenLockMessageInput.setSingleLine(false);
        screenLockMessageInput.setMinLines(3);
        screenLockMessageInput.setText(config.optString("message", "Aplikacja jest obecnie aktualizowana."));
        screenLockEndsAtInput = input("2027-01-01T22:00:00+01:00", InputType.TYPE_CLASS_TEXT);
        screenLockEndsAtInput.setText(config.optString("ends_at", config.optString("endsAt", "")));
        panel.addView(text("Nagłówek", 11, MUTED, true));
        panel.addView(screenLockHeadingInput);
        panel.addView(text("Komunikat", 11, MUTED, true));
        panel.addView(screenLockMessageInput);
        panel.addView(text("Data i godzina zakończenia (ISO 8601)", 11, MUTED, true));
        panel.addView(screenLockEndsAtInput);

        screenLockImagePreview = new ImageView(this);
        screenLockImagePreview.setScaleType(ImageView.ScaleType.CENTER_CROP);
        Bitmap currentImage = decodeEditorImage(pendingScreenLockImageDataUri == null ? "" : pendingScreenLockImageDataUri);
        if (currentImage != null) {
            screenLockImagePreview.setImageBitmap(currentImage);
            panel.addView(screenLockImagePreview, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(160)));
        } else {
            panel.addView(text("Nie wybrano grafiki.", 11, MUTED, false));
        }
        LinearLayout imageActions = new LinearLayout(this);
        imageActions.addView(actionButton("Wybierz grafikę", this::chooseScreenLockImage),
                new LinearLayout.LayoutParams(0, dp(48), 1));
        imageActions.addView(actionButton("Usuń grafikę", () -> {
            pendingScreenLockImageDataUri = null;
            if (screenLockImagePreview != null) screenLockImagePreview.setImageDrawable(null);
            Toast.makeText(this, "Grafika zostanie usunięta po zapisaniu.", Toast.LENGTH_SHORT).show();
        }), new LinearLayout.LayoutParams(0, dp(48), 1));
        panel.addView(imageActions);
        panel.addView(actionButton("Zapisz ustawienia blokady", this::saveScreenLockConfig),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
        addCard(panel);
    }

    private void chooseScreenLockImage() {
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            startActivityForResult(Intent.createChooser(intent, "Wybierz grafikę blokady"), PICK_SCREEN_LOCK_IMAGE);
        } catch (Exception error) {
            Toast.makeText(this, "Nie udało się otworzyć wyboru grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void saveScreenLockConfig() {
        if (screenLockEnabledCheck == null || screenLockHeadingInput == null ||
                screenLockMessageInput == null || screenLockEndsAtInput == null) return;
        if (requestInProgress) return;
        try {
            JSONObject body = new JSONObject();
            body.put("enabled", screenLockEnabledCheck.isChecked());
            body.put("heading", screenLockHeadingInput.getText().toString().trim());
            body.put("message", screenLockMessageInput.getText().toString().trim());
            body.put("endsAt", screenLockEndsAtInput.getText().toString().trim());
            if (pendingScreenLockImageDataUri == null) body.put("imageDataUrl", JSONObject.NULL);
            else body.put("imageDataUrl", pendingScreenLockImageDataUri);
            requestInProgress = true;
            setStatus("Zapisywanie blokady testerów…");
            io.execute(() -> {
                try {
                    api.post("/api/admin/screen-lock", body);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zapisano blokadę testerów.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("admin-screen-lock"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                        setStatus("Nie udało się zapisać blokady.");
                    });
                }
            });
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się przygotować ustawień blokady.", Toast.LENGTH_SHORT).show();
        }
    }

    private void renderSeasons(JSONObject response, JSONObject tasksResponse, JSONObject cosmeticsResponse, JSONObject endedSeason) {
        pageContent.removeAllViews();
        JSONObject seasonData = response.optJSONObject("season");
        if (seasonData == null) {
            addTextCard("Aktualnie nie ma opublikowanego aktywnego karnetu sezonowego.", MUTED);
            renderEndedSeasonRewards(endedSeason);
            return;
        }
        JSONObject season = seasonData.optJSONObject("season");
        if (season == null) season = seasonData;
        String seasonName = season.optString("name", "BrawlDaily Seasons");
        addHero(seasonName, season.optString("subtitle", "Zdobywaj XP, wykonuj zadania i odbieraj nagrody sezonowe."));
        int xp = seasonData.optInt("xp", 0);
        int level = seasonData.optInt("level", 1);
        boolean premium = seasonData.optBoolean("premium");
        addMetric("Twój poziom sezonowy", "Poziom " + level + "  ·  " + xp + " XP",
                "Premium: " + (premium ? "aktywne" : "nieaktywne") +
                        (seasonData.isNull("nextXp") ? "  ·  Maksymalny poziom" : "  ·  Następny próg: " + seasonData.optString("nextXp") + " XP"));
        if (!premium) {
            LinearLayout premiumPanel = card();
            premiumPanel.addView(text("Odblokuj ścieżkę Premium", 15, ACCENT, true));
            premiumPanel.addView(text("Cena: " + season.optString("premium_price", "—") +
                    " BC. Serwer sprawdzi saldo i wykona zakup.", 11, MUTED, false));
            premiumPanel.addView(actionButton("Kup karnet Premium", this::purchaseSeasonPremium));
            addCard(premiumPanel);
        }

        JSONArray levels = seasonData.optJSONArray("levels");
        TextView rewardsTitle = text("Nagrody karnetu", 18, ACCENT, true);
        rewardsTitle.setPadding(0, dp(14), 0, dp(8));
        addCard(rewardsTitle);
        if (levels != null) {
            for (int i = 0; i < levels.length(); i++) {
                JSONObject entry = levels.optJSONObject(i);
                if (entry == null) continue;
                int levelNo = entry.optInt("level", i + 1);
                int threshold = entry.optInt("xp_required");
                boolean unlocked = xp >= threshold;
                LinearLayout panel = card();
                panel.addView(text("Poziom " + levelNo + "  ·  " + threshold + " XP", 14, WHITE, true));
                JSONObject free = entry.optJSONObject("free_reward");
                JSONObject paid = entry.optJSONObject("premium_reward");
                addSeasonReward(panel, levelNo, "free", free, unlocked, entry.optBoolean("freeClaimed"), premium);
                addSeasonReward(panel, levelNo, "premium", paid, unlocked, entry.optBoolean("premiumClaimed"), premium);
                addCard(panel);
            }
        }

        TextView tasksTitle = text("Zadania sezonowe", 18, ACCENT, true);
        tasksTitle.setPadding(0, dp(16), 0, dp(8));
        addCard(tasksTitle);
        JSONArray tasks = tasksResponse == null ? null : tasksResponse.optJSONArray("tasks");
        if (tasks == null || tasks.length() == 0) {
            addTextCard("Brak dostępnych zadań sezonowych.", MUTED);
        } else {
            String[] categories = {"daily", "weekly", "seasonal", "special"};
            String[] labels = {"Codzienne", "Tygodniowe", "Sezonowe", "Specjalne"};
            for (int c = 0; c < categories.length; c++) {
                boolean categoryHeader = false;
                for (int i = 0; i < tasks.length(); i++) {
                    JSONObject task = tasks.optJSONObject(i);
                    if (task == null || !categories[c].equals(task.optString("category"))) continue;
                    if (!categoryHeader) {
                        TextView header = text(labels[c], 15, WHITE, true);
                        header.setPadding(0, dp(10), 0, dp(5));
                        addCard(header);
                        categoryHeader = true;
                    }
                    String id = task.optString("id");
                    int progress = task.optInt("progress");
                    int target = task.optInt("target_count", 1);
                    boolean claimed = task.optBoolean("claimed");
                    boolean locked = task.optBoolean("locked");
                    boolean complete = task.optBoolean("complete");
                    LinearLayout panel = card();
                    panel.addView(text(task.optString("title", id), 14, WHITE, true));
                    panel.addView(text(task.optString("description", ""), 11, MUTED, false));
                    panel.addView(text(progress + " / " + target + "  ·  +" + task.optString("xp_reward", "0") + " XP", 12, ACCENT, true));
                    panel.addView(text("Status: " + (claimed ? "Odebrane" : locked ? "Zablokowane do " + task.optString("unlockAt", "później") : complete ? "Gotowe do odbioru" : "W trakcie"),
                            10, claimed ? Color.rgb(134, 218, 172) : MUTED, false));
                    if (!claimed && complete && !locked) {
                        panel.addView(actionButton("Odbierz XP", () -> claimSeasonTask(id)));
                    }
                    addCard(panel);
                }
            }
        }

        TextView cosmeticTitle = text("Kosmetyki sezonowe", 18, ACCENT, true);
        cosmeticTitle.setPadding(0, dp(16), 0, dp(8));
        addCard(cosmeticTitle);
        JSONArray cosmeticItems = cosmeticsResponse == null ? null : cosmeticsResponse.optJSONArray("items");
        if (cosmeticItems == null || cosmeticItems.length() == 0) {
            addTextCard("Nie ma jeszcze kosmetyków sezonowych do pokazania.", MUTED);
        } else {
            JSONObject equipped = cosmeticsResponse.optJSONObject("equipped");
            for (int i = 0; i < cosmeticItems.length(); i++) {
                JSONObject item = cosmeticItems.optJSONObject(i);
                if (item == null) continue;
                boolean owned = item.optBoolean("owned");
                boolean equippable = item.optBoolean("equippable");
                String slot = item.optString("category");
                String id = item.optString("id");
                LinearLayout panel = card();
                panel.addView(text(item.optString("name", "Kosmetyk"), 14, WHITE, true));
                panel.addView(text(item.optString("description", ""), 11, MUTED, false));
                panel.addView(text(item.optString("rarity", "—") + "  ·  " + slot + (owned ? "  ·  Posiadasz" : "  ·  Podgląd"), 10, ACCENT, true));
                if (owned && equippable) {
                    panel.addView(actionButton("Załóż kosmetyk", () -> equipSeasonCosmetic(slot, id)));
                }
                addCard(panel);
            }
        }
        renderEndedSeasonRewards(endedSeason);
        setStatus("Karnet, zadania i kosmetyki sezonowe pobrane z BrawlDaily.");
    }

    private void renderEndedSeasonRewards(JSONObject endedSeason) {
        JSONObject season = endedSeason == null ? null : endedSeason.optJSONObject("season");
        JSONArray rewards = endedSeason == null ? null : endedSeason.optJSONArray("rewards");
        if (season == null || rewards == null || rewards.length() == 0) return;
        TextView heading = text("Zaległe nagrody z zakończonego sezonu", 18, ACCENT, true);
        heading.setPadding(0, dp(18), 0, dp(8));
        addCard(heading);
        addTextCard(season.optString("name", "Zakończony sezon") + " · " + rewards.length() + " nagród czeka na odbiór.", MUTED);
        for (int i = 0; i < rewards.length(); i++) {
            JSONObject reward = rewards.optJSONObject(i);
            if (reward == null) continue;
            LinearLayout panel = card();
            panel.addView(text("Poziom " + reward.optString("level") + " · " + reward.optString("track"), 13, WHITE, true));
            panel.addView(text(reward.optString("name", reward.optString("type", "Nagroda")), 12, ACCENT, true));
            panel.addView(text(reward.optString("description", ""), 11, MUTED, false));
            addCard(panel);
        }
        String seasonId = season.optString("id", "");
        if (!seasonId.isEmpty()) {
            addCard(actionButton("Odbierz wszystkie zaległe nagrody", () -> claimEndedSeasonRewards(seasonId)));
        }
    }

    private void claimEndedSeasonRewards(String seasonId) {
        if (seasonId == null || seasonId.isEmpty() || requestInProgress) return;
        new android.app.AlertDialog.Builder(this).setTitle("Odebrać zaległe nagrody?")
                .setMessage("Serwer przyzna wszystkie dostępne nieodebrane nagrody z zakończonego sezonu.")
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Odbierz", (dialog, which) -> {
                    requestInProgress = true;
                    setStatus("Odbieranie nagród sezonowych…");
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("seasonId", seasonId);
                            JSONObject result = api.post("/api/seasons/ended", body);
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Odebrano " + result.optString("claimed", "wszystkie") + " nagród z sezonu " +
                                        result.optString("season", "") + ".", Toast.LENGTH_LONG).show();
                                loadModule(findModule("seasons"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void addSeasonReward(LinearLayout panel, int level, String track, JSONObject reward,
                                 boolean unlocked, boolean claimed, boolean premiumOwned) {
        String title = "premium".equals(track) ? "Premium" : "Darmowa";
        String rewardText = reward == null ? "Brak nagrody" :
                reward.optString("name", reward.optString("type", "Nagroda")) +
                        ("brawlcoins".equals(reward.optString("type")) ? " · " + reward.optString("amount", "0") + " BC" : "");
        panel.addView(text(title + ": " + rewardText, 11, "premium".equals(track) ? ACCENT : MUTED, true));
        if (claimed) {
            panel.addView(text("Odebrano", 10, Color.rgb(134, 218, 172), false));
        } else if (unlocked && ("free".equals(track) || premiumOwned)) {
            panel.addView(actionButton("Odbierz " + title.toLowerCase(), () -> claimSeasonReward(level, track)));
        } else if ("premium".equals(track) && !premiumOwned) {
            panel.addView(text("Wymaga Premium", 10, MUTED, false));
        }
    }

    private void claimSeasonReward(int level, String track) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("level", level);
                payload.put("track", track);
                api.post("/api/seasons/rewards/claim", payload);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Odebrano nagrodę sezonową.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("seasons"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void claimSeasonTask(String taskId) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("taskId", taskId);
                api.post("/api/seasons/tasks", payload);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Zadanie ukończone. XP dodano do konta.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("seasons"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void purchaseSeasonPremium() {
        if (requestInProgress) return;
        new android.app.AlertDialog.Builder(this)
                .setTitle("Karnet Premium")
                .setMessage("Kupić karnet Premium za BrawlCoins? Zakup zostanie zweryfikowany i rozliczony przez serwer.")
                .setNegativeButton("Anuluj", (dialog, which) -> dialog.dismiss())
                .setPositiveButton("Kupuję", (dialog, which) -> {
                    requestInProgress = true;
                    io.execute(() -> {
                        try {
                            api.post("/api/seasons/premium", new JSONObject());
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Karnet Premium aktywowany.", Toast.LENGTH_SHORT).show();
                                loadModule(findModule("seasons"));
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                            });
                        }
                    });
                }).show();
    }

    private void equipSeasonCosmetic(String slot, String cosmeticId) {
        if (requestInProgress) return;
        io.execute(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("slot", slot);
                payload.put("cosmeticId", cosmeticId);
                api.patch("/api/seasons/cosmetics", payload);
                runOnUiThread(() -> {
                    Toast.makeText(this, "Założono kosmetyk sezonowy.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("seasons"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show());
            }
        });
    }

    private void renderWallet(JSONObject data) {
        pageContent.removeAllViews();
        addMetric("Twoje saldo", data.optString("balance", "0") + " BC",
                "Łączny stan wynika z historii transakcji BrawlDaily.");
        addMetric("Łącznie zdobyte", data.optString("earned", "0") + " BC",
                "Suma dodatnich nagród zapisanych na koncie.");
        addMetric("Dzisiaj zdobyto", data.optString("todayEarned", "0") + " / " + data.optString("dailyCap", "—") + " BC",
                "Dzienny limit nagród z misji i osiągnięć.");
        TextView header = text("Ostatnie transakcje", 18, ACCENT, true);
        header.setPadding(0, dp(12), 0, dp(8));
        addCard(header);
        JSONArray entries = data.optJSONArray("entries");
        if (entries == null || entries.length() == 0) {
            addTextCard("Nie ma jeszcze transakcji do wyświetlenia.", MUTED);
            return;
        }
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.optJSONObject(i);
            if (entry == null) continue;
            int amount = entry.optInt("amount");
            LinearLayout panel = card();
            panel.addView(text(entry.optString("reason", "Transakcja BrawlDaily"), 13, WHITE, true));
            panel.addView(text((amount > 0 ? "+" : "") + amount + " BC", 17,
                    amount >= 0 ? Color.rgb(134, 218, 172) : Color.rgb(255, 139, 139), true));
            panel.addView(text("Saldo po transakcji: " + entry.optString("balance_after", "—") +
                    " BC  ·  " + entry.optString("created_at", ""), 10, MUTED, false));
            addCard(panel);
        }
    }

    private void renderRewards(JSONObject data) {
        pageContent.removeAllViews();
        addMetric("Seria dziennych nagród", data.optString("streak", "0") + " dni",
                "Odbieraj nagrody regularnie, aby budować serię.");
        addMetric("Pozostały dzienny limit BC", data.optString("dailyBcRemaining", "—") + " BC",
                "Limit dotyczy nagród z misji, osiągnięć i programu nagród.");
        addRewardAction("Dzienny Drop", "Losowa nagroda po odebraniu co najmniej jednej misji dziennej.",
                data.optBoolean("canDailyDrop"), data.optBoolean("dropClaimed"), "daily_drop", null);
        addRewardAction("Otwórz Box", "Wykorzystuje Box z Twojego portfela.", data.optBoolean("canDailyBox"),
                false, "crafted_box", null);
        addRewardAction("Kalendarz nagród", "Dzisiejsza nagroda z kalendarza.",
                !data.optBoolean("calendarClaimed") && data.optJSONObject("calendarReward") != null,
                data.optBoolean("calendarClaimed"), "calendar", null);
        addRewardAction("Bonus za pierwsze logowanie", "Dzienny bonus konta.",
                data.optBoolean("firstLoginAvailable"), !data.optBoolean("firstLoginAvailable"),
                "first_login", null);
        addRewardAction("Szczęśliwy dzień", "Specjalna nagroda dnia po wykonaniu misji dziennej.",
                data.optBoolean("luckyDayAvailable"), false, "lucky_day", null);
        addRewardAction("Łańcuch misji", "Nagroda po ukończeniu wszystkich misji w łańcuchu.",
                data.optBoolean("chainReady") && !data.optBoolean("chainClaimed"),
                data.optBoolean("chainClaimed"), "daily_chain", null);
        addRewardAction("Weekendowa skrzynia", "Wymaga wykonania wymaganej liczby misji tygodniowych.",
                data.optBoolean("weekendAvailable"), data.optBoolean("weekendClaimed"), "weekend", null);

        JSONArray milestones = data.optJSONArray("milestones");
        if (milestones != null && milestones.length() > 0) {
            TextView title = text("Kamienie milowe", 18, ACCENT, true);
            title.setPadding(0, dp(12), 0, dp(8));
            addCard(title);
            for (int i = 0; i < milestones.length(); i++) {
                JSONObject item = milestones.optJSONObject(i);
                if (item == null) continue;
                boolean ready = item.optBoolean("unlocked") && !item.optBoolean("claimed");
                addRewardAction(item.optString("name", "Kamień milowy"),
                        "Próg: " + item.optString("threshold", "—") + " BC",
                        ready, item.optBoolean("claimed"), "milestone", item.optString("id"));
            }
        }
        JSONArray vault = data.optJSONArray("vault");
        if (vault != null && vault.length() > 0) {
            TextView title = text("Skarbiec nagród", 18, ACCENT, true);
            title.setPadding(0, dp(12), 0, dp(8));
            addCard(title);
            for (int i = 0; i < vault.length(); i++) {
                JSONObject item = vault.optJSONObject(i);
                if (item == null) continue;
                boolean owned = item.optBoolean("owned");
                addRewardAction(item.optString("emoji", "✦") + "  " + item.optString("name", "Nagroda"),
                        item.optString("description", "") + "  ·  Klucze: " + item.optString("costKeys", "—"),
                        !owned, owned, "vault", item.optString("id"));
            }
        }
        JSONObject wallet = data.optJSONObject("wallet");
        if (wallet != null) {
            addMetric("Fragmenty", wallet.optString("fragments", "0") + " / " + data.optString("fragmentGoal", "—"),
                    "Wymień zebrane fragmenty na nagrodę.");
            if (wallet.optInt("fragments") >= data.optInt("fragmentGoal", Integer.MAX_VALUE)) {
                addRewardAction("Wymień fragmenty", "Odbierz nagrodę za pełny zestaw fragmentów.",
                        true, false, "exchange_fragments", null);
            }
        }
        if (data.optJSONObject("dropOdds") != null) renderJson(data.optJSONObject("dropOdds"), "Szanse Dropów");
    }

    private void addRewardAction(String title, String detail, boolean available, boolean claimed,
                                 String action, String id) {
        LinearLayout panel = card();
        panel.addView(text(title, 14, WHITE, true));
        panel.addView(text(detail, 11, MUTED, false));
        if (claimed) panel.addView(text("Odebrano", 11, Color.rgb(134, 218, 172), true));
        else if (available) panel.addView(actionButton("Odbierz", () -> claimProgramReward(action, id)));
        else panel.addView(text("Obecnie niedostępne", 10, MUTED, false));
        addCard(panel);
    }

    private void claimProgramReward(String action, String id) {
        if (requestInProgress) return;
        requestInProgress = true;
        setStatus("Odbieranie nagrody…");
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                if ("daily_drop".equals(action)) {
                    body.put("action", "open");
                    body.put("kind", "drop");
                } else if ("crafted_box".equals(action)) {
                    body.put("action", "open");
                    body.put("kind", "crafted_box");
                } else {
                    body.put("action", action);
                    if (id != null && !id.isEmpty()) body.put("id", id);
                }
                api.post("/api/rewards", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Nagroda odebrana.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("rewards"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    setStatus("Nie udało się odebrać nagrody.");
                });
            }
        });
    }

    private void renderInventory(JSONObject data) {
        pageContent.removeAllViews();
        JSONObject equipped = data.optJSONObject("equipped");
        if (equipped != null) {
            addTextCard("Aktywne wyposażenie", MUTED);
            addMetric("Piny", equipped.optJSONArray("pinIds") == null ? "Brak" : equipped.optJSONArray("pinIds").toString(),
                    "Możesz zmienić wyposażenie poniżej.");
            addMetric("Spraye", equipped.optJSONArray("sprayIds") == null ? "Brak" : equipped.optJSONArray("sprayIds").toString(),
                    "Możesz zmienić wyposażenie poniżej.");
        }
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("Twój ekwipunek jest na razie pusty.", MUTED);
            return;
        }
        TextView title = text("Posiadane przedmioty", 18, ACCENT, true);
        title.setPadding(0, dp(12), 0, dp(8));
        addCard(title);
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            String itemId = item.optString("id");
            String category = item.optString("category");
            LinearLayout panel = card();
            panel.addView(text(item.optString("emoji", "✦") + "  " + item.optString("name", "Przedmiot"), 14, WHITE, true));
            panel.addView(text(item.optString("description", ""), 11, MUTED, false));
            panel.addView(text("Kategoria: " + category + "  ·  Rzadkość: " + item.optString("rarity", "—"), 10, ACCENT, true));
            if (item.optString("image_url").startsWith("http")) panel.addView(text("Grafika przedmiotu dostępna w katalogu BrawlDaily.", 10, MUTED, false));
            panel.addView(actionButton("Załóż przedmiot", () -> equipInventoryItem(itemId, category)));
            addCard(panel);
        }
    }

    private void equipInventoryItem(String itemId, String category) {
        if (requestInProgress) return;
        try {
            JSONObject payload = new JSONObject();
            switch (category) {
                case "pin": payload.put("pinIds", new JSONArray().put(itemId)); break;
                case "spray": payload.put("sprayIds", new JSONArray().put(itemId)); break;
                case "profile_icon": payload.put("profileIconId", itemId); break;
                case "title": payload.put("titleId", itemId); break;
                case "profile_theme": payload.put("profileThemeId", itemId); break;
                default: Toast.makeText(this, "Tego przedmiotu nie można założyć.", Toast.LENGTH_SHORT).show(); return;
            }
            requestInProgress = true;
            setStatus("Aktualizowanie wyposażenia…");
            io.execute(() -> {
                try {
                    api.patch("/api/inventory", payload);
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, "Zaktualizowano wyposażenie.", Toast.LENGTH_SHORT).show();
                        loadModule(findModule("inventory"));
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        requestInProgress = false;
                        Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            });
        } catch (JSONException error) {
            setStatus("Nie udało się przygotować ustawień wyposażenia.");
        }
    }

    private void renderAdmin(JSONObject data, JSONObject catalog) {
        pageContent.removeAllViews();
        if (!currentMe.optBoolean("isAdmin")) {
            addTextCard("Brak uprawnień administratora.", Color.rgb(255, 139, 139));
            return;
        }
        JSONObject counts = data.optJSONObject("counts");
        if (counts != null) {
            addMetric("Użytkownicy", counts.optString("users", "0"), "Wszystkie zarejestrowane konta.");
            addMetric("Połączone konta", counts.optString("linked", "0"), "Konta Brawl Stars powiązane z BrawlDaily.");
            addMetric("Odebrane misje", counts.optString("claims", "0"), "Liczba zapisanych odbiorów misji.");
            addMetric("Wydane BC", counts.optString("issued", "0"), "Łączna liczba przyznanych BrawlCoins.");
            addMetric("Otwarte zgłoszenia", counts.optString("open_reports", "0"), "Zgłoszenia oczekujące na reakcję.");
            addMetric("Testerzy", counts.optString("testers", "0"), "Konta testerów.");
        }
        JSONArray config = data.optJSONArray("config");
        JSONArray missions = catalog == null ? null : catalog.optJSONArray("missions");
        if (config != null) {
            TextView heading = text("Konfiguracja misji", 18, ACCENT, true);
            heading.setPadding(0, dp(12), 0, dp(8));
            addCard(heading);
            for (int i = 0; i < config.length(); i++) {
                JSONObject item = config.optJSONObject(i);
                if (item == null) continue;
                String id = item.optString("mission_id");
                JSONObject meta = null;
                if (missions != null) for (int n = 0; n < missions.length(); n++) {
                    JSONObject candidate = missions.optJSONObject(n);
                    if (candidate != null && id.equals(candidate.optString("id"))) { meta = candidate; break; }
                }
                String label = meta == null ? id : meta.optString("title", id);
                EditText reward = input("Domyślna nagroda", InputType.TYPE_CLASS_NUMBER);
                reward.setText(item.isNull("bc_override") ? "" : item.optString("bc_override"));
                LinearLayout panel = card();
                panel.addView(text(label, 13, WHITE, true));
                panel.addView(text(item.optBoolean("active", true) ? "Aktywna" : "Wyłączona", 11, MUTED, false));
                panel.addView(reward);
                String missionId = id;
                panel.addView(actionButton(item.optBoolean("active", true) ? "Wyłącz misję" : "Włącz misję", () ->
                        updateMissionConfig(missionId, !item.optBoolean("active", true), reward.getText().toString())));
                panel.addView(actionButton("Zapisz nagrodę BC", () ->
                        updateMissionConfig(missionId, item.optBoolean("active", true), reward.getText().toString())));
                addCard(panel);
            }
        }
        JSONArray reports = data.optJSONArray("reports");
        if (reports != null) {
            TextView heading = text("Zgłoszenia użytkowników", 18, ACCENT, true);
            heading.setPadding(0, dp(12), 0, dp(8));
            addCard(heading);
            for (int i = 0; i < reports.length(); i++) {
                JSONObject report = reports.optJSONObject(i);
                if (report == null) continue;
                String status = report.optString("status");
                LinearLayout panel = card();
                panel.addView(text("#" + report.optString("id") + "  ·  " + report.optString("reason"), 13, WHITE, true));
                panel.addView(text("Zgłaszający: " + report.optString("reporter") + "  ·  " +
                        report.optString("target_type") + ": " + report.optString("target_id"), 10, MUTED, false));
                panel.addView(text("Status: " + status, 11, ACCENT, true));
                if ("open".equals(status)) {
                    EditText resolution = input("Opis podjętego działania", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
                    panel.addView(resolution);
                    String reportId = report.optString("id");
                    panel.addView(actionButton("Oznacz jako rozwiązane", () ->
                            resolveAdminReport(reportId, "actioned", resolution.getText().toString())));
                    panel.addView(actionButton("Odrzuć zgłoszenie", () ->
                            resolveAdminReport(reportId, "dismissed", resolution.getText().toString())));
                } else if (!report.optString("resolution").isEmpty()) {
                    panel.addView(text(report.optString("resolution"), 11, MUTED, false));
                }
                addCard(panel);
            }
        }
        if (currentMe.optBoolean("isAdmin")) {
            addSectionCard("Edytor aplikacji", "Edycja tekstu natywnego ekranu startowego.", "editor");
        }
    }

    private void updateMissionConfig(String missionId, boolean active, String rewardText) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", "mission_config");
                body.put("missionId", missionId);
                body.put("active", active);
                body.put("bc", rewardText == null || rewardText.trim().isEmpty() ? JSONObject.NULL : Integer.parseInt(rewardText.trim()));
                api.post("/api/admin", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Zapisano konfigurację misji.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("admin"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Błąd zapisu: " + error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void resolveAdminReport(String reportId, String status, String resolution) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", "resolve_report");
                body.put("id", Long.parseLong(reportId));
                body.put("status", status);
                body.put("resolution", resolution == null ? "" : resolution);
                api.post("/api/admin", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Zaktualizowano zgłoszenie.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("admin"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void renderProfile(JSONObject data) {
        pageContent.removeAllViews();
        JSONObject profile = data.optJSONObject("profile");
        if (profile == null) {
            addTextCard("Nie znaleziono profilu użytkownika.", Color.rgb(255, 139, 139));
            return;
        }
        addTextCard("Edytuj profil. Zmiany zapisują się na Twoim koncie BrawlDaily.", MUTED);
        EditText displayName = input("Nazwa wyświetlana", InputType.TYPE_CLASS_TEXT);
        displayName.setText(profile.optString("display_name", ""));
        EditText username = input("Nazwa użytkownika", InputType.TYPE_CLASS_TEXT);
        username.setText(profile.optString("username", ""));
        EditText bio = input("Opis profilu", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        bio.setSingleLine(false);
        bio.setMinLines(3);
        bio.setText(profile.optString("bio", ""));
        EditText visibilityProfile = input("public / friends / private", InputType.TYPE_CLASS_TEXT);
        visibilityProfile.setText(profile.optString("vis_profile", "public"));
        EditText visibilityCoins = input("public / friends / private", InputType.TYPE_CLASS_TEXT);
        visibilityCoins.setText(profile.optString("vis_bc", "public"));
        EditText visibilityStats = input("public / friends / private", InputType.TYPE_CLASS_TEXT);
        visibilityStats.setText(profile.optString("vis_stats", "public"));
        EditText visibilityAchievements = input("public / friends / private", InputType.TYPE_CLASS_TEXT);
        visibilityAchievements.setText(profile.optString("vis_achievements", "public"));

        LinearLayout panel = card();
        panel.addView(text("Nazwa wyświetlana", 11, MUTED, true));
        panel.addView(displayName);
        panel.addView(text("Nazwa użytkownika (zmiana co 14 dni)", 11, MUTED, true));
        panel.addView(username);
        panel.addView(text("Opis profilu", 11, MUTED, true));
        panel.addView(bio);
        panel.addView(text("Widoczność profilu", 11, ACCENT, true));
        panel.addView(visibilityProfile);
        panel.addView(text("Widoczność BrawlCoins", 11, ACCENT, true));
        panel.addView(visibilityCoins);
        panel.addView(text("Widoczność statystyk", 11, ACCENT, true));
        panel.addView(visibilityStats);
        panel.addView(text("Widoczność osiągnięć", 11, ACCENT, true));
        panel.addView(visibilityAchievements);
        panel.addView(actionButton("Zapisz profil", () -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("displayName", displayName.getText().toString());
                payload.put("username", username.getText().toString());
                payload.put("bio", bio.getText().toString());
                payload.put("visProfile", visibilityProfile.getText().toString().trim().toLowerCase());
                payload.put("visBc", visibilityCoins.getText().toString().trim().toLowerCase());
                payload.put("visStats", visibilityStats.getText().toString().trim().toLowerCase());
                payload.put("visAchievements", visibilityAchievements.getText().toString().trim().toLowerCase());
                if (requestInProgress) return;
                requestInProgress = true;
                io.execute(() -> {
                    try {
                        JSONObject saved = api.patch("/api/profile", payload);
                        runOnUiThread(() -> {
                            requestInProgress = false;
                            Toast.makeText(this, "Zapisano profil.", Toast.LENGTH_SHORT).show();
                            loadModule(findModule("profile"));
                        });
                    } catch (Exception error) {
                        runOnUiThread(() -> {
                            requestInProgress = false;
                            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                        });
                    }
                });
            } catch (JSONException error) {
                setStatus("Nie udało się przygotować zmian profilu.");
            }
        }));
        addCard(panel);
        addTextCard("Widoczność możesz ustawić na public, friends albo private. Serwer sprawdzi ograniczenia zmiany nazwy użytkownika.", MUTED);

        LinearLayout danger = card();
        danger.addView(text("Usunięcie konta", 16, Color.rgb(255, 139, 139), true));
        danger.addView(text("Usunięcie jest trwałe. Serwer usuwa konto oraz powiązane dane BrawlDaily, w tym profil, połączone konto gry, saldo, historię, misje i osiągnięcia.", 11, MUTED, false));
        danger.addView(actionButton("Usuń moje konto BrawlDaily", this::confirmAccountDeletion),
                new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50)));
        addCard(danger);
    }

    private void confirmAccountDeletion() {
        JSONObject user = currentMe.optJSONObject("user");
        String expectedEmail = user == null ? "" : user.optString("email", "");
        if (expectedEmail.isEmpty()) {
            Toast.makeText(this, "Nie udało się odczytać adresu konta.", Toast.LENGTH_SHORT).show();
            return;
        }
        EditText confirmation = input("Wpisz dokładnie: " + expectedEmail, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        new android.app.AlertDialog.Builder(this)
                .setTitle("Potwierdź trwałe usunięcie konta")
                .setMessage("Tej operacji nie można cofnąć. Aby kontynuować, wpisz dokładny adres e-mail przypisany do konta.")
                .setView(confirmation)
                .setNegativeButton("Anuluj", null)
                .setPositiveButton("Usuń konto i dane", (dialog, which) -> {
                    if (!expectedEmail.equals(confirmation.getText().toString().trim())) {
                        Toast.makeText(this, "Adres e-mail nie jest zgodny. Konto nie zostało usunięte.", Toast.LENGTH_LONG).show();
                        return;
                    }
                    if (requestInProgress) return;
                    requestInProgress = true;
                    showLoading("Usuwanie konta i danych…");
                    io.execute(() -> {
                        try {
                            JSONObject body = new JSONObject();
                            body.put("confirm", expectedEmail);
                            api.delete("/api/account", body);
                            api.clearSession();
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                currentMe = new JSONObject();
                                showLogin("Konto BrawlDaily zostało usunięte.");
                            });
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                requestInProgress = false;
                                Toast.makeText(this, "Nie udało się usunąć konta: " + error.getMessage(), Toast.LENGTH_LONG).show();
                                loadModule(findModule("profile"));
                            });
                        }
                    });
                }).show();
    }

    private void renderFriends(JSONObject data) {
        pageContent.removeAllViews();
        LinearLayout add = card();
        add.addView(text("Dodaj znajomego", 16, ACCENT, true));
        EditText username = input("Nazwa użytkownika BrawlDaily", InputType.TYPE_CLASS_TEXT);
        add.addView(username);
        add.addView(actionButton("Wyślij zaproszenie", () ->
                friendAction("request", 0, username.getText().toString().trim())));
        addCard(add);
        renderFriendList("Otrzymane zaproszenia", data.optJSONArray("incoming"), "incoming");
        renderFriendList("Twoi znajomi", data.optJSONArray("friends"), "friends");
        renderFriendList("Wysłane zaproszenia", data.optJSONArray("outgoing"), "outgoing");
        renderFriendList("Zablokowani użytkownicy", data.optJSONArray("blocked"), "blocked");
    }

    private void renderFriendList(String title, JSONArray users, String group) {
        TextView heading = text(title, 17, ACCENT, true);
        heading.setPadding(0, dp(12), 0, dp(8));
        addCard(heading);
        if (users == null || users.length() == 0) {
            addTextCard("Brak pozycji w tej sekcji.", MUTED);
            return;
        }
        for (int i = 0; i < users.length(); i++) {
            JSONObject friend = users.optJSONObject(i);
            if (friend == null) continue;
            LinearLayout panel = card();
            panel.addView(text(friend.optString("display_name", friend.optString("username", "Użytkownik")), 14, WHITE, true));
            panel.addView(text("@" + friend.optString("username", "") + "  ·  " + friend.optString("status", "accepted"), 11, MUTED, false));
            long id = friend.optLong("id");
            String username = friend.optString("username");
            if ("incoming".equals(group)) {
                panel.addView(actionButton("Akceptuj", () -> friendAction("accept", id, null)));
                panel.addView(actionButton("Odrzuć", () -> friendAction("decline", id, null)));
            } else if ("friends".equals(group)) {
                panel.addView(actionButton("Usuń ze znajomych", () -> friendAction("remove", id, null)));
                panel.addView(actionButton("Zablokuj", () -> friendAction("block", 0, username)));
            } else if ("outgoing".equals(group)) {
                panel.addView(actionButton("Anuluj zaproszenie", () -> friendAction("remove", id, null)));
            } else if ("blocked".equals(group)) {
                panel.addView(actionButton("Odblokuj", () -> friendAction("unblock", id, null)));
            }
            addCard(panel);
        }
    }

    private void friendAction(String action, long id, String username) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("action", action);
                if (id > 0) body.put("id", id);
                if (username != null && !username.isEmpty()) body.put("username", username);
                api.post("/api/friends", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Zaktualizowano znajomych.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("friends"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void renderReports(JSONObject data) {
        pageContent.removeAllViews();
        LinearLayout form = card();
        form.addView(text("Wyślij zgłoszenie", 16, ACCENT, true));
        EditText targetType = input("profile / user / other / appeal", InputType.TYPE_CLASS_TEXT);
        targetType.setText("profile");
        EditText targetId = input("Identyfikator profilu lub zgłoszenia", InputType.TYPE_CLASS_TEXT);
        EditText reason = input("Opisz problem (min. 10 znaków)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        reason.setSingleLine(false);
        reason.setMinLines(3);
        form.addView(targetType);
        form.addView(targetId);
        form.addView(reason);
        form.addView(actionButton("Wyślij zgłoszenie", () -> {
            try {
                JSONObject body = new JSONObject();
                body.put("targetType", targetType.getText().toString().trim().toLowerCase());
                body.put("targetId", targetId.getText().toString().trim());
                body.put("reason", reason.getText().toString().trim());
                if (requestInProgress) return;
                requestInProgress = true;
                io.execute(() -> {
                    try {
                        api.post("/api/reports", body);
                        runOnUiThread(() -> {
                            requestInProgress = false;
                            Toast.makeText(this, "Wysłano zgłoszenie.", Toast.LENGTH_SHORT).show();
                            loadModule(findModule("reports"));
                        });
                    } catch (Exception error) {
                        runOnUiThread(() -> {
                            requestInProgress = false;
                            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                        });
                    }
                });
            } catch (JSONException error) {
                setStatus("Nie udało się przygotować zgłoszenia.");
            }
        }));
        addCard(form);

        JSONArray items = data.optJSONArray("items");
        TextView heading = text("Historia zgłoszeń", 17, ACCENT, true);
        heading.setPadding(0, dp(12), 0, dp(8));
        addCard(heading);
        if (items == null || items.length() == 0) {
            addTextCard("Nie wysłano jeszcze żadnych zgłoszeń.", MUTED);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text(item.optString("reason"), 13, WHITE, true));
            panel.addView(text(item.optString("target_type") + " · " + item.optString("target_id"), 11, MUTED, false));
            panel.addView(text("Status: " + item.optString("status"), 11, ACCENT, true));
            if (!item.optString("resolution").isEmpty()) panel.addView(text(item.optString("resolution"), 11, MUTED, false));
            addCard(panel);
        }
    }

    private void renderFavorites(JSONObject data) {
        pageContent.removeAllViews();
        LinearLayout form = card();
        form.addView(text("Dodaj ulubioną pozycję", 16, ACCENT, true));
        EditText kind = input("brawler / mode / map / club / mission / achievement", InputType.TYPE_CLASS_TEXT);
        kind.setText("brawler");
        EditText itemId = input("Identyfikator pozycji", InputType.TYPE_CLASS_TEXT);
        EditText label = input("Nazwa do wyświetlenia", InputType.TYPE_CLASS_TEXT);
        form.addView(kind);
        form.addView(itemId);
        form.addView(label);
        form.addView(actionButton("Dodaj do ulubionych", () -> {
            try {
                JSONObject body = new JSONObject();
                body.put("kind", kind.getText().toString().trim().toLowerCase());
                body.put("itemId", itemId.getText().toString().trim());
                body.put("label", label.getText().toString().trim());
                if (requestInProgress) return;
                requestInProgress = true;
                io.execute(() -> {
                    try {
                        api.post("/api/favorites", body);
                        runOnUiThread(() -> {
                            requestInProgress = false;
                            Toast.makeText(this, "Dodano do ulubionych.", Toast.LENGTH_SHORT).show();
                            loadModule(findModule("favorites"));
                        });
                    } catch (Exception error) {
                        runOnUiThread(() -> {
                            requestInProgress = false;
                            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                        });
                    }
                });
            } catch (JSONException error) {
                setStatus("Nie udało się przygotować ulubionej pozycji.");
            }
        }));
        addCard(form);
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("Nie masz jeszcze zapisanych ulubionych pozycji.", MUTED);
            return;
        }
        TextView heading = text("Zapisane pozycje", 17, ACCENT, true);
        heading.setPadding(0, dp(12), 0, dp(8));
        addCard(heading);
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text(item.optString("label"), 14, WHITE, true));
            panel.addView(text(item.optString("kind") + " · " + item.optString("item_id"), 10, MUTED, false));
            String kindValue = item.optString("kind");
            String idValue = item.optString("item_id");
            panel.addView(actionButton("Usuń z ulubionych", () -> removeFavorite(kindValue, idValue)));
            addCard(panel);
        }
    }

    private void removeFavorite(String kind, String itemId) {
        if (requestInProgress) return;
        requestInProgress = true;
        io.execute(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("kind", kind);
                body.put("itemId", itemId);
                api.delete("/api/favorites", body);
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, "Usunięto z ulubionych.", Toast.LENGTH_SHORT).show();
                    loadModule(findModule("favorites"));
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    requestInProgress = false;
                    Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void renderRankings(JSONObject data) {
        pageContent.removeAllViews();
        LinearLayout scopes = new LinearLayout(this);
        scopes.setOrientation(LinearLayout.HORIZONTAL);
        String[] scopeIds = {"global", "friends", "weekly", "monthly", "seasonal"};
        String[] scopeLabels = {"Globalny", "Znajomi", "Tydzień", "Miesiąc", "Sezon"};
        for (int i = 0; i < scopeIds.length; i++) {
            String scope = scopeIds[i];
            scopes.addView(actionButton(scopeLabels[i], () -> loadRankingScope(scope)));
        }
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.addView(scopes);
        addCard(scroll);
        String scope = data.optString("scope", "global");
        addTextCard("Ranking: " + scope, MUTED);
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            addTextCard("Brak wyników w tym rankingu.", MUTED);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout panel = card();
            panel.addView(text("#" + item.optString("rank") + "  " + item.optString("displayName", item.optString("username")), 14,
                    item.optBoolean("me") ? ACCENT : WHITE, true));
            panel.addView(text("@" + item.optString("username") + "  ·  " + item.optString("score") + " BC", 11, MUTED, false));
            addCard(panel);
        }
    }

    private void loadRankingScope(String scope) {
        setStatus("Pobieranie rankingu…");
        io.execute(() -> {
            try {
                JSONObject data = api.get("/api/rankings?scope=" + scope);
                runOnUiThread(() -> {
                    pageContent.removeAllViews();
                    renderRankings(data);
                    setStatus("Ranking zaktualizowany.");
                });
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show());
            }
        });
    }

    private void renderJson(JSONObject object, String title) {
        if (object == null) return;
        addTextCard("Dane modułu: " + title, MUTED);
        renderObjectContents(object, 0);
    }

    private void renderObjectContents(JSONObject object, int depth) {
        if (object == null || depth > 3) return;
        JSONArray names = object.names();
        if (names == null) return;
        for (int i = 0; i < names.length() && i < 45; i++) {
            String key = names.optString(i);
            Object value = object.opt(key);
            if (value == null || value == JSONObject.NULL) continue;
            if (value instanceof JSONObject) {
                LinearLayout panel = card();
                panel.addView(text(pretty(key), 14, ACCENT, true));
                addCard(panel);
                renderObjectContents((JSONObject) value, depth + 1);
            } else if (value instanceof JSONArray) {
                JSONArray array = (JSONArray) value;
                LinearLayout panel = card();
                panel.addView(text(pretty(key) + "  (" + array.length() + ")", 14, ACCENT, true));
                addCard(panel);
                for (int n = 0; n < array.length() && n < 20; n++) {
                    Object item = array.opt(n);
                    if (item instanceof JSONObject) renderObjectContents((JSONObject) item, depth + 1);
                    else if (item != null && item != JSONObject.NULL) {
                        LinearLayout row = card();
                        row.addView(text(String.valueOf(item), 12, WHITE, false));
                        addCard(row);
                    }
                }
            } else if (value instanceof Boolean || value instanceof Number || value instanceof String) {
                String textValue = String.valueOf(value);
                if (textValue.length() > 500) textValue = textValue.substring(0, 500) + "…";
                LinearLayout row = card();
                row.addView(text(pretty(key), 11, MUTED, true));
                row.addView(text(textValue, 13, WHITE, false));
                addCard(row);
            }
        }
    }

    private String pretty(String raw) {
        String value = raw.replaceAll("([a-z])([A-Z])", "$1 $2").replace('_', ' ');
        if (value.isEmpty()) return value;
        return value.substring(0, 1).toUpperCase() + value.substring(1);
    }

    private void renderModuleList() {
        pageContent.removeAllViews();
        addTextCard("Wybierz sekcję. Dane są pobierane z istniejącego API BrawlDaily.", MUTED);
        for (Module module : modules) {
            if (("admin".equals(module.id) || module.id.startsWith("admin-")) && !currentMe.optBoolean("isAdmin")) continue;
            if ("tester-tools".equals(module.id) && !currentMe.optBoolean("isTester")) continue;
            LinearLayout panel = card();
            panel.addView(text(module.title, 15, WHITE, true));
            panel.addView(actionButton("Otwórz moduł", () -> openSection(module.id)));
            addCard(panel);
        }
        if (currentMe.optBoolean("isAdmin")) {
            LinearLayout panel = card();
            panel.addView(text("Edytor aplikacji", 15, WHITE, true));
            panel.addView(text("Edycja tekstów natywnego ekranu startowego.", 11, MUTED, false));
            panel.addView(actionButton("Otwórz edytor", () -> openSection("editor")));
            addCard(panel);
        }
    }

    private String nativeEditorPathForSection(String section) {
        switch (section) {
            case "home": return "/native-home";
            case "connect": return "/native-connect";
            case "missions": return "/native-missions";
            case "achievements": return "/native-achievements";
            case "rewards": return "/native-rewards";
            case "wallet": return "/native-wallet";
            case "market": return "/native-market";
            case "seasons": return "/native-seasons";
            case "inventory": return "/native-inventory";
            case "rankings": return "/native-rankings";
            case "friends": return "/native-friends";
            case "profile": return "/native-profile";
            case "favorites": return "/native-favorites";
            case "analytics": return "/native-analytics";
            case "reports": return "/native-reports";
            default: return null;
        }
    }

    private String[] nativeEditorPaths() {
        return new String[]{"/native-home", "/native-connect", "/native-missions", "/native-achievements",
                "/native-rewards", "/native-wallet", "/native-market", "/native-seasons", "/native-inventory",
                "/native-rankings", "/native-friends", "/native-profile", "/native-favorites",
                "/native-analytics", "/native-reports"};
    }

    private String[] nativeEditorLabels() {
        return new String[]{"Ekran główny", "Konto Brawl Stars", "Misje", "Osiągnięcia", "Dropy i nagrody",
                "BrawlCoins", "Market", "Karnet sezonowy", "Ekwipunek", "Rankingi",
                "Znajomi", "Profil", "Ulubione", "Statystyki", "Zgłoszenia"};
    }

    private boolean nativeEditorHasUnsavedChanges() {
        return nativeEditorElements != null && !nativeEditorElements.toString().equals(nativeEditorSavedJson);
    }

    private void requestLoadEditorPath(String nextPath) {
        if (nextPath == null || nextPath.trim().isEmpty()) return;
        if (nativeEditorSaveInFlight) {
            Toast.makeText(this, "Trwa zapisywanie edytora. Poczekaj na zakończenie.", Toast.LENGTH_SHORT).show();
            return;
        }
        Runnable load = () -> {
            selectedNativeEditorPath = nextPath;
            selectedNativeElementId = null;
            loadEditor();
        };
        if (nativeEditorHasUnsavedChanges()) {
            new android.app.AlertDialog.Builder(this)
                    .setTitle("Niezapisane zmiany")
                    .setMessage("Zmiany na bieżącym ekranie nie zostały zapisane. Odrzucić je i wczytać inną sekcję?")
                    .setNegativeButton("Anuluj", null)
                    .setPositiveButton("Odrzuć i wczytaj", (dialog, which) -> load.run())
                    .show();
        } else {
            load.run();
        }
    }

    private void loadEditor() {
        if (!currentMe.optBoolean("isAdmin")) {
            addTextCard("Brak uprawnień administratora.", Color.rgb(255, 139, 139));
            return;
        }
        setStatus("Wczytywanie ustawień edytora…");
        io.execute(() -> {
            try {
                JSONObject response = api.get("/api/site-builder?path=" + Uri.encode(selectedNativeEditorPath));
                JSONObject doc = response.optJSONObject("document");
                JSONObject elements = doc == null ? new JSONObject() : doc.optJSONObject("elements");
                if (elements == null) elements = new JSONObject();
                JSONObject values = elements;
                runOnUiThread(() -> {
                    nativeEditorElements = values;
                    nativeEditorSavedJson = values.toString();
                    nativeEditorSaveInFlight = false;
                    renderNativeEditor(values);
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    pageContent.removeAllViews();
                    addTextCard("Błąd wczytywania edytora: " + error.getMessage(), Color.rgb(255, 139, 139));
                });
            }
        });
    }

    private void renderNativeEditor(JSONObject elements) {
        nativeEditorElements = elements == null ? new JSONObject() : elements;
        pageContent.removeAllViews();
        addTextCard("Edytor wizualny aplikacji. Każda sekcja ma oddzielny dokument i własne elementy. Dodawaj, zaznaczaj, przeciągaj i edytuj komponenty; zapis trafia do istniejącej bazy PostgreSQL.", MUTED);

        LinearLayout pageSelectPanel = card();
        pageSelectPanel.addView(text("Edytowana sekcja aplikacji", 14, ACCENT, true));
        String[] pagePaths = nativeEditorPaths();
        String[] pageLabels = nativeEditorLabels();
        Spinner pageSpinner = nativeSpinner(pageLabels);
        int selectedIndex = 0;
        for (int i = 0; i < pagePaths.length; i++) if (pagePaths[i].equals(selectedNativeEditorPath)) selectedIndex = i;
        pageSpinner.setSelection(selectedIndex, false);
        pageSelectPanel.addView(pageSpinner);
        pageSelectPanel.addView(actionButton("Wczytaj wybraną sekcję", () -> {
            int index = pageSpinner.getSelectedItemPosition();
            if (index >= 0 && index < pagePaths.length) requestLoadEditorPath(pagePaths[index]);
        }));
        addCard(pageSelectPanel);

        LinearLayout tools = new LinearLayout(this);
        tools.setOrientation(LinearLayout.HORIZONTAL);
        tools.setPadding(0, dp(4), 0, dp(8));
        tools.addView(actionButton("+ Tekst", () -> addNativeElement("text")));
        tools.addView(actionButton("+ Przycisk", () -> addNativeElement("button")));
        tools.addView(actionButton("+ Panel", () -> addNativeElement("panel")));
        tools.addView(actionButton("+ Kształt", () -> addNativeElement("shape")));
        tools.addView(actionButton("+ Obraz", () -> addNativeElement("image")));
        HorizontalScrollView toolScroll = new HorizontalScrollView(this);
        toolScroll.setHorizontalScrollBarEnabled(false);
        toolScroll.addView(tools);
        addCard(toolScroll);

        nativeEditorCanvas = new FrameLayout(this);
        nativeEditorCanvas.setBackground(rounded(SURFACE_ALT, 18, Color.rgb(80, 66, 96)));
        nativeEditorCanvas.setPadding(dp(6), dp(6), dp(6), dp(6));
        addCard(nativeEditorCanvas);
        renderNativeCanvas();
        renderNativeLayers();

        renderNativeProperties();

        if ("/native-home".equals(selectedNativeEditorPath)) {
            TextView homeTitle = text("Stałe elementy ekranu startowego", 17, ACCENT, true);
            homeTitle.setPadding(0, dp(14), 0, dp(8));
            addCard(homeTitle);
            addEditorField(nativeEditorElements, "builder:native-home-title", "Nagłówek ekranu", "Witaj w BrawlDaily");
            addEditorField(nativeEditorElements, "builder:native-home-subtitle", "Opis ekranu",
                    "Codzienne misje, osiągnięcia i nagrody dla graczy Brawl Stars.");
        }

        LinearLayout saveRow = new LinearLayout(this);
        saveRow.setOrientation(LinearLayout.HORIZONTAL);
        saveRow.addView(actionButton("Zapisz wszystkie zmiany", this::saveNativeEditor),
                new LinearLayout.LayoutParams(0, dp(52), 1));
        saveRow.addView(actionButton("Odśwież", () -> requestLoadEditorPath(selectedNativeEditorPath)),
                new LinearLayout.LayoutParams(dp(112), dp(52)));
        addCard(saveRow);
        setStatus("Edytor natywny gotowy. Zaznacz element na planszy, aby go edytować.");
    }

    private void renderNativeCanvas() {
        if (nativeEditorCanvas == null) return;
        nativeEditorCanvas.removeAllViews();
        int maxHeight = 470;
        JSONArray names = nativeEditorElements.names();
        if (names != null) {
            for (int i = 0; i < names.length(); i++) {
                String id = names.optString(i);
                JSONObject item = nativeEditorElements.optJSONObject(id);
                JSONObject created = item == null ? null : item.optJSONObject("created");
                if (created == null || item.optBoolean("deleted")) continue;
                maxHeight = Math.max(maxHeight, Math.min(1800, created.optInt("y", 24) + created.optInt("height", 72) + 32));
                View view = createNativeElementView(id, item, true);
                if (view == null) continue;
                int width = dp(Math.max(24, Math.min(1000, created.optInt("width", 220))));
                int height = dp(Math.max(24, Math.min(1000, created.optInt("height", 72))));
                FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(width, height, Gravity.TOP | Gravity.LEFT);
                params.leftMargin = dp(created.optInt("x", 24));
                params.topMargin = dp(created.optInt("y", 24));
                nativeEditorCanvas.addView(view, params);
                if (item.optBoolean("hidden")) view.setAlpha(0.35f);
                attachNativeDrag(view, id);
            }
        }
        nativeEditorCanvas.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(maxHeight)));
        addNativeCenterGuides();
        nativeEditorCanvas.invalidate();
    }

    private void addNativeCenterGuides() {
        if (nativeEditorCanvas == null) return;
        nativeVerticalCenterGuide = new View(this);
        nativeVerticalCenterGuide.setBackgroundColor(Color.rgb(255, 200, 61));
        nativeVerticalCenterGuide.setAlpha(0.78f);
        nativeVerticalCenterGuide.setVisibility(View.GONE);
        nativeHorizontalCenterGuide = new View(this);
        nativeHorizontalCenterGuide.setBackgroundColor(Color.rgb(255, 200, 61));
        nativeHorizontalCenterGuide.setAlpha(0.78f);
        nativeHorizontalCenterGuide.setVisibility(View.GONE);
        int centerX = nativeEditorCanvas.getWidth() / 2;
        int centerY = nativeEditorCanvas.getHeight() / 2;
        FrameLayout.LayoutParams vertical = new FrameLayout.LayoutParams(dp(1), ViewGroup.LayoutParams.MATCH_PARENT,
                Gravity.TOP | Gravity.LEFT);
        vertical.leftMargin = centerX;
        FrameLayout.LayoutParams horizontal = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1),
                Gravity.TOP | Gravity.LEFT);
        horizontal.topMargin = centerY;
        nativeEditorCanvas.addView(nativeVerticalCenterGuide, vertical);
        nativeEditorCanvas.addView(nativeHorizontalCenterGuide, horizontal);
    }

    private View createNativeElementView(String id, JSONObject item, boolean editorMode) {
        JSONObject created = item.optJSONObject("created");
        if (created == null) return null;
        String type = created.optString("type", "text");
        String value = created.optString("text", "");
        JSONObject style = item.optJSONObject("style");
        int foreground = parseEditorColor(style == null ? null : style.optString("color", null), WHITE);
        int background = parseEditorColor(style == null ? null : style.optString("backgroundColor", null),
                "button".equals(type) ? ACCENT : SURFACE);
        int stroke = editorMode && id.equals(selectedNativeElementId) ? ACCENT : Color.TRANSPARENT;

        if ("image".equals(type)) {
            ImageView image = new ImageView(this);
            image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            Bitmap bitmap = decodeEditorImage(created.optString("image", item.optString("image", "")));
            if (bitmap != null) image.setImageBitmap(bitmap);
            else {
                image.setImageDrawable(rounded(SURFACE, 12, stroke));
                image.setBackground(rounded(SURFACE, 12, stroke));
                image.setContentDescription("Wybierz grafikę w panelu właściwości");
            }
            if (stroke != Color.TRANSPARENT) image.setBackground(rounded(SURFACE, 12, stroke));
            if (!editorMode) image.setOnClickListener(v -> performNativeElementAction(id, item, created.optString("href")));
            return image;
        }

        if ("shape".equals(type)) {
            View shape = new View(this);
            shape.setBackground(rounded(background, 12, stroke));
            if (!editorMode) shape.setOnClickListener(v -> performNativeElementAction(id, item, created.optString("href")));
            return shape;
        }

        TextView view = text(value.isEmpty() ? ("button".equals(type) ? "Przycisk" :
                "panel".equals(type) ? "Panel" : "Nowy tekst") : value,
                style == null ? 15 : parseEditorSize(style.optString("fontSize", "15")), foreground, true);
        view.setGravity("button".equals(type) ? Gravity.CENTER : Gravity.CENTER_VERTICAL);
        view.setPadding(dp(10), dp(6), dp(10), dp(6));
        if ("button".equals(type)) view.setBackground(rounded(background, 16, stroke));
        else if ("panel".equals(type)) view.setBackground(rounded(background, 14, stroke));
        else if (stroke != Color.TRANSPARENT) view.setBackground(rounded(SURFACE, 12, stroke));
        if (!editorMode) view.setOnClickListener(v -> performNativeElementAction(id, item, created.optString("href")));
        return view;
    }

    private int parseEditorColor(String value, int fallback) {
        if (value == null || value.trim().isEmpty()) return fallback;
        try { return Color.parseColor(value.trim()); } catch (Exception ignored) { return fallback; }
    }

    private int parseEditorSize(String value) {
        try { return Math.max(8, Math.min(48, Integer.parseInt(value.replace("px", "").trim()))); }
        catch (Exception ignored) { return 15; }
    }

    private Bitmap decodeEditorImage(String dataUri) {
        try {
            int comma = dataUri.indexOf(',');
            if (comma < 0 || !dataUri.startsWith("data:image/")) return null;
            byte[] bytes = Base64.decode(dataUri.substring(comma + 1), Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (Exception ignored) { return null; }
    }

    private void attachNativeDrag(View view, String elementId) {
        view.setOnTouchListener(new View.OnTouchListener() {
            float downX, downY;
            int startLeft, startTop;
            boolean moved;
            @Override public boolean onTouch(View target, android.view.MotionEvent event) {
                FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) target.getLayoutParams();
                if (event.getAction() == android.view.MotionEvent.ACTION_DOWN) {
                    selectedNativeElementId = elementId;
                    downX = event.getRawX();
                    downY = event.getRawY();
                    startLeft = params.leftMargin;
                    startTop = params.topMargin;
                    moved = false;
                    return true;
                }
                if (event.getAction() == android.view.MotionEvent.ACTION_MOVE) {
                    int dx = Math.round(event.getRawX() - downX);
                    int dy = Math.round(event.getRawY() - downY);
                    if (Math.abs(dx) + Math.abs(dy) > dp(4)) moved = true;
                    int proposedLeft = Math.max(-dp(80), Math.min(nativeEditorCanvas.getWidth() - target.getWidth() + dp(40), startLeft + dx));
                    int proposedTop = Math.max(-dp(80), Math.min(dp(1800), startTop + dy));
                    int canvasCenterX = nativeEditorCanvas.getWidth() / 2;
                    int canvasCenterY = nativeEditorCanvas.getHeight() / 2;
                    boolean snapX = Math.abs(proposedLeft + target.getWidth() / 2 - canvasCenterX) <= dp(14);
                    boolean snapY = Math.abs(proposedTop + target.getHeight() / 2 - canvasCenterY) <= dp(14);
                    params.leftMargin = snapX ? canvasCenterX - target.getWidth() / 2 : proposedLeft;
                    params.topMargin = snapY ? canvasCenterY - target.getHeight() / 2 : proposedTop;
                    if (nativeVerticalCenterGuide != null) nativeVerticalCenterGuide.setVisibility(snapX ? View.VISIBLE : View.GONE);
                    if (nativeHorizontalCenterGuide != null) nativeHorizontalCenterGuide.setVisibility(snapY ? View.VISIBLE : View.GONE);
                    nativeEditorCanvas.updateViewLayout(target, params);
                    return true;
                }
                if (event.getAction() == android.view.MotionEvent.ACTION_UP ||
                        event.getAction() == android.view.MotionEvent.ACTION_CANCEL) {
                    if (nativeVerticalCenterGuide != null) nativeVerticalCenterGuide.setVisibility(View.GONE);
                    if (nativeHorizontalCenterGuide != null) nativeHorizontalCenterGuide.setVisibility(View.GONE);
                    JSONObject item = nativeEditorElements.optJSONObject(elementId);
                    JSONObject created = item == null ? null : item.optJSONObject("created");
                    if (created != null) {
                        try {
                            created.put("x", Math.round(params.leftMargin / getResources().getDisplayMetrics().density));
                            created.put("y", Math.round(params.topMargin / getResources().getDisplayMetrics().density));
                        } catch (JSONException ignored) { }
                    }
                    renderNativeEditor(nativeEditorElements);
                    return true;
                }
                return true;
            }
        });
    }

    private void addNativeElement(String type) {
        try {
            String id = "builder:native-" + System.currentTimeMillis();
            int count = nativeEditorElements.length();
            JSONObject created = new JSONObject();
            created.put("type", type);
            created.put("text", "image".equals(type) ? "" :
                    "button".equals(type) ? "Nowy przycisk" :
                    "panel".equals(type) ? "Nowy panel" :
                    "shape".equals(type) ? "" : "Nowy tekst");
            created.put("href", "");
            created.put("image", JSONObject.NULL);
            created.put("x", 24);
            created.put("y", 24 + Math.min(count, 7) * 82);
            created.put("width", "shape".equals(type) ? 160 : 220);
            created.put("height", "shape".equals(type) ? 64 : 72);
            JSONObject item = new JSONObject();
            item.put("created", created);
            item.put("style", new JSONObject().put("color", "#FFFFFF")
                    .put("backgroundColor", "button".equals(type) ? "#FFC83D" : "#221B2E")
                    .put("fontSize", "16"));
            nativeEditorElements.put(id, item);
            selectedNativeElementId = id;
            renderNativeEditor(nativeEditorElements);
            if ("image".equals(type)) chooseNativeImage();
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się dodać elementu.", Toast.LENGTH_SHORT).show();
        }
    }

    private void chooseNativeImage() {
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            startActivityForResult(Intent.createChooser(intent, "Wybierz grafikę"), PICK_NATIVE_IMAGE);
        } catch (Exception error) {
            Toast.makeText(this, "Nie udało się otworzyć wyboru grafiki.", Toast.LENGTH_SHORT).show();
        }
    }

    private void renderNativeLayers() {
        TextView heading = text("Warstwy i elementy", 16, ACCENT, true);
        heading.setPadding(0, dp(12), 0, dp(6));
        addCard(heading);
        JSONArray names = nativeEditorElements.names();
        if (names == null || names.length() == 0) {
            addTextCard("Nie ma jeszcze elementów na planszy.", MUTED);
            return;
        }
        for (int i = 0; i < names.length(); i++) {
            String id = names.optString(i);
            JSONObject item = nativeEditorElements.optJSONObject(id);
            JSONObject created = item == null ? null : item.optJSONObject("created");
            if (created == null || item.optBoolean("deleted")) continue;
            String label = created.optString("type", "element") + "  ·  " +
                    created.optString("text", "").trim();
            if (label.length() > 54) label = label.substring(0, 54) + "…";
            if (item.optBoolean("hidden")) label += "  ·  ukryty";
            final String elementId = id;
            addCard(actionButton((elementId.equals(selectedNativeElementId) ? "✓ " : "") +
                    label + "  [" + elementId + "]", () -> {
                selectedNativeElementId = elementId;
                renderNativeEditor(nativeEditorElements);
            }));
        }
    }

    private void renderNativeProperties() {
        if (selectedNativeElementId == null) {
            addTextCard("Zaznacz element na planszy albo dodaj nowy, aby edytować jego właściwości.", MUTED);
            return;
        }
        JSONObject item = nativeEditorElements.optJSONObject(selectedNativeElementId);
        JSONObject created = item == null ? null : item.optJSONObject("created");
        if (created == null) {
            selectedNativeElementId = null;
            addTextCard("Zaznacz element na planszy, aby edytować jego właściwości.", MUTED);
            return;
        }
        LinearLayout panel = card();
        panel.addView(text("Właściwości elementu", 17, ACCENT, true));
        panel.addView(text(selectedNativeElementId + "  ·  " + created.optString("type"), 10, MUTED, false));
        EditText elementText = input("Tekst elementu", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        elementText.setSingleLine(false);
        elementText.setMinLines(2);
        elementText.setText(created.optString("text", ""));
        panel.addView(text("Tekst", 11, MUTED, true));
        panel.addView(elementText);

        CheckBox hiddenCheck = new CheckBox(this);
        hiddenCheck.setText("Element ukryty na ekranie aplikacji");
        hiddenCheck.setTextColor(WHITE);
        hiddenCheck.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        hiddenCheck.setChecked(item.optBoolean("hidden"));
        panel.addView(hiddenCheck);

        EditText href = input("np. /missions albo https://…", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        href.setText(created.optString("href", ""));
        panel.addView(text("Adres po kliknięciu (gdy nie sterujesz elementem)", 11, MUTED, true));
        panel.addView(href);

        EditText elementAction = input("none / open / close / toggle", InputType.TYPE_CLASS_TEXT);
        elementAction.setText(item.optString("action", "none"));
        EditText targetId = input("ID elementu docelowego, np. builder:native-…", InputType.TYPE_CLASS_TEXT);
        targetId.setText(item.optString("targetId", ""));
        EditText openAnimation = input("fade / slide-up / zoom / none", InputType.TYPE_CLASS_TEXT);
        openAnimation.setText(item.optString("openAnimation", "fade"));
        EditText clickAnimation = input("press / pulse / none", InputType.TYPE_CLASS_TEXT);
        clickAnimation.setText(item.optString("clickAnimation", "press"));
        panel.addView(text("Działanie przycisku", 11, MUTED, true));
        panel.addView(elementAction);
        panel.addView(text("Element, którym steruje przycisk", 11, MUTED, true));
        panel.addView(targetId);
        panel.addView(actionButton("Wybierz element z listy", () -> {
            ArrayList<String> ids = new ArrayList<>();
            ArrayList<String> labels = new ArrayList<>();
            JSONArray candidates = nativeEditorElements.names();
            if (candidates != null) {
                for (int i = 0; i < candidates.length(); i++) {
                    String id = candidates.optString(i);
                    if (id.equals(selectedNativeElementId)) continue;
                    JSONObject candidate = nativeEditorElements.optJSONObject(id);
                    JSONObject candidateCreated = candidate == null ? null : candidate.optJSONObject("created");
                    if (candidateCreated == null || candidate.optBoolean("deleted")) continue;
                    String summary = candidateCreated.optString("text", "").trim();
                    if (summary.length() > 26) summary = summary.substring(0, 26) + "…";
                    ids.add(id);
                    labels.add(candidateCreated.optString("type", "element") + " · " +
                            (summary.isEmpty() ? id : summary) + "  [" + id + "]");
                }
            }
            if (ids.isEmpty()) {
                Toast.makeText(this, "Dodaj najpierw drugi element, który ma być celem akcji.", Toast.LENGTH_SHORT).show();
                return;
            }
            String[] options = labels.toArray(new String[0]);
            String[] values = ids.toArray(new String[0]);
            new android.app.AlertDialog.Builder(this).setTitle("Wybierz element docelowy")
                    .setItems(options, (dialog, which) -> targetId.setText(values[which])).show();
        }));
        panel.addView(text("Animacja otwierania", 11, MUTED, true));
        panel.addView(openAnimation);
        panel.addView(text("Animacja kliknięcia", 11, MUTED, true));
        panel.addView(clickAnimation);

        CheckBox countdownEnabled = new CheckBox(this);
        countdownEnabled.setText("Ten element ma być odliczaniem");
        countdownEnabled.setTextColor(WHITE);
        countdownEnabled.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        countdownEnabled.setChecked(item.optBoolean("countdown"));
        EditText countdownEnd = input("2027-01-01T22:00:00Z", InputType.TYPE_CLASS_TEXT);
        countdownEnd.setText(item.optString("countdownEnd", ""));
        panel.addView(countdownEnabled);
        panel.addView(text("Koniec odliczania (data ISO 8601)", 11, MUTED, true));
        panel.addView(countdownEnd);

        EditText position = input("x,y", InputType.TYPE_CLASS_TEXT);
        position.setText(created.optInt("x", 24) + "," + created.optInt("y", 24));
        panel.addView(text("Pozycja na planszy (X,Y)", 11, MUTED, true));
        panel.addView(position);

        EditText size = input("szerokość,wysokość", InputType.TYPE_CLASS_TEXT);
        size.setText(created.optInt("width", 220) + "," + created.optInt("height", 72));
        panel.addView(text("Rozmiar elementu (szerokość,wysokość)", 11, MUTED, true));
        panel.addView(size);

        JSONObject style = item.optJSONObject("style");
        EditText background = input("#221B2E", InputType.TYPE_CLASS_TEXT);
        background.setText(style == null ? "#221B2E" : style.optString("backgroundColor", "#221B2E"));
        panel.addView(text("Kolor tła / kształtu", 11, MUTED, true));
        panel.addView(background);
        EditText color = input("#FFFFFF", InputType.TYPE_CLASS_TEXT);
        color.setText(style == null ? "#FFFFFF" : style.optString("color", "#FFFFFF"));
        panel.addView(text("Kolor tekstu", 11, MUTED, true));
        panel.addView(color);

        String selectedId = selectedNativeElementId;
        panel.addView(actionButton("Zastosuj właściwości", () -> {
            try {
                JSONObject current = nativeEditorElements.optJSONObject(selectedId);
                JSONObject config = current == null ? null : current.optJSONObject("created");
                if (current == null || config == null) return;
                String destination = href.getText().toString().trim();
                if (!destination.isEmpty() && !destination.startsWith("/") && !destination.startsWith("https://")) {
                    Toast.makeText(this, "Adres musi zaczynać się od / albo https://", Toast.LENGTH_LONG).show();
                    return;
                }
                String actionValue = elementAction.getText().toString().trim().toLowerCase();
                String targetValue = targetId.getText().toString().trim();
                String openAnimationValue = openAnimation.getText().toString().trim().toLowerCase();
                String clickAnimationValue = clickAnimation.getText().toString().trim().toLowerCase();
                String countdownEndValue = countdownEnd.getText().toString().trim();
                boolean countdownEnabledValue = countdownEnabled.isChecked();
                if (!actionValue.matches("none|open|close|toggle")) {
                    Toast.makeText(this, "Działanie musi mieć wartość none, open, close albo toggle.", Toast.LENGTH_LONG).show();
                    return;
                }
                if (!openAnimationValue.matches("fade|slide-up|zoom|none") ||
                        !clickAnimationValue.matches("press|pulse|none")) {
                    Toast.makeText(this, "Wybierz prawidłowe animacje.", Toast.LENGTH_LONG).show();
                    return;
                }
                if (!"none".equals(actionValue)) {
                    JSONObject targetItem = nativeEditorElements.optJSONObject(targetValue);
                    if (targetValue.isEmpty() || targetValue.equals(selectedId) ||
                            targetItem == null || targetItem.optJSONObject("created") == null ||
                            targetItem.optBoolean("deleted")) {
                        Toast.makeText(this, "Wybierz istniejący, inny element jako cel przycisku.", Toast.LENGTH_LONG).show();
                        return;
                    }
                }
                Instant countdownInstant = null;
                if (countdownEnabledValue) {
                    countdownInstant = Instant.parse(countdownEndValue);
                    if (countdownInstant.toEpochMilli() <= System.currentTimeMillis()) {
                        Toast.makeText(this, "Data końcowa odliczania musi być w przyszłości.", Toast.LENGTH_LONG).show();
                        return;
                    }
                }
                String[] xy = position.getText().toString().split(",");
                String[] wh = size.getText().toString().split(",");
                if (xy.length != 2 || wh.length != 2) throw new NumberFormatException("Wpisz dwie liczby w polach X,Y i szerokość,wysokość.");
                config.put("text", elementText.getText().toString());
                current.put("hidden", hiddenCheck.isChecked());
                config.put("href", destination);
                if ("none".equals(actionValue)) {
                    current.remove("action");
                    current.remove("targetId");
                } else {
                    current.put("action", actionValue);
                    current.put("targetId", targetValue);
                }
                current.put("openAnimation", openAnimationValue);
                current.put("clickAnimation", clickAnimationValue);
                current.put("countdown", countdownEnabledValue);
                if (countdownEnabledValue) current.put("countdownEnd", countdownInstant.toString());
                else current.remove("countdownEnd");
                config.put("x", Math.max(-1000, Math.min(1000, Integer.parseInt(xy[0].trim()))));
                config.put("y", Math.max(-1000, Math.min(1800, Integer.parseInt(xy[1].trim()))));
                config.put("width", Math.max(24, Math.min(1000, Integer.parseInt(wh[0].trim()))));
                config.put("height", Math.max(24, Math.min(1000, Integer.parseInt(wh[1].trim()))));
                Color.parseColor(background.getText().toString().trim());
                Color.parseColor(color.getText().toString().trim());
                JSONObject newStyle = current.optJSONObject("style");
                if (newStyle == null) newStyle = new JSONObject();
                newStyle.put("backgroundColor", background.getText().toString().trim());
                newStyle.put("color", color.getText().toString().trim());
                current.put("style", newStyle);
                renderNativeEditor(nativeEditorElements);
                setStatus("Zastosowano właściwości. Naciśnij „Zapisz wszystkie zmiany”, aby utrwalić je w bazie.");
            } catch (Exception error) {
                Toast.makeText(this, "Nieprawidłowe właściwości: " + error.getMessage(), Toast.LENGTH_LONG).show();
            }
        }));
        panel.addView(actionButton("Usuń element", () -> {
            nativeEditorElements.remove(selectedId);
            selectedNativeElementId = null;
            renderNativeEditor(nativeEditorElements);
        }));
        if ("image".equals(created.optString("type"))) {
            panel.addView(actionButton("Wybierz / zmień obraz", this::chooseNativeImage));
        }
        addCard(panel);
    }

    private void saveNativeEditor() {
        if (!currentMe.optBoolean("isAdmin")) {
            Toast.makeText(this, "Brak uprawnień administratora.", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            if (nativeEditorSaveInFlight) {
                Toast.makeText(this, "Zapis już trwa.", Toast.LENGTH_SHORT).show();
                return;
            }
            String savePath = selectedNativeEditorPath;
            String savedSnapshot = nativeEditorElements.toString();
            JSONObject document = new JSONObject();
            document.put("elements", new JSONObject(savedSnapshot));
            JSONObject payload = new JSONObject();
            payload.put("path", savePath);
            payload.put("document", document);
            nativeEditorSaveInFlight = true;
            setStatus("Zapisywanie projektu ekranu…");
            io.execute(() -> {
                try {
                    api.post("/api/site-builder", payload);
                    runOnUiThread(() -> {
                        nativeEditorSaveInFlight = false;
                        nativeEditorSavedJson = savedSnapshot;
                        boolean moreChanges = nativeEditorHasUnsavedChanges();
                        setStatus(moreChanges
                                ? "Zapisano poprzednią wersję. Masz jeszcze nowe, niezapisane zmiany."
                                : "Zapisano elementy sekcji " + savePath + " w PostgreSQL.");
                        Toast.makeText(this, moreChanges
                                ? "Zapisano. Zostały nowe zmiany do zapisania."
                                : "Zapisano wszystkie zmiany.", Toast.LENGTH_SHORT).show();
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> {
                        nativeEditorSaveInFlight = false;
                        setStatus("Błąd zapisu: " + error.getMessage());
                    });
                }
            });
        } catch (JSONException error) {
            setStatus("Nie udało się przygotować dokumentu edytora.");
        }
    }

    private void addEditorField(JSONObject elements, String id, String label, String fallback) {
        JSONObject item = elements.optJSONObject(id);
        String existing = item == null ? fallback : item.optString("text", fallback);
        LinearLayout panel = card();
        panel.addView(text(label, 13, ACCENT, true));
        EditText field = input("Wpisz tekst", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        field.setSingleLine(false);
        field.setMinLines(2);
        field.setText(existing);
        panel.addView(field);
        panel.addView(actionButton("Zapisz tekst", () -> saveEditorText(elements, id, field.getText().toString())));
        addCard(panel);
    }

    private void saveEditorText(JSONObject elements, String id, String value) {
        try {
            JSONObject item = elements.optJSONObject(id);
            if (item == null) item = new JSONObject();
            item.put("text", value);
            elements.put(id, item);
            nativeEditorElements = elements;
            saveNativeEditor();
        } catch (JSONException error) {
            setStatus("Nie udało się przygotować danych do zapisu.");
        }
    }

    private void renderNativeHomeElements(JSONObject elements) {
        if (elements == null) return;
        for (CountDownTimer timer : nativeCountdownTimers.values()) timer.cancel();
        nativeCountdownTimers.clear();
        nativeHomeElements = elements;
        nativeHomeElementViews.clear();
        JSONArray names = elements.names();
        if (names == null) return;
        FrameLayout layout = new FrameLayout(this);
        layout.setBackground(rounded(SURFACE_ALT, 18, Color.rgb(60, 49, 74)));
        int maxHeight = 72;
        boolean any = false;
        for (int i = 0; i < names.length(); i++) {
            String id = names.optString(i);
            JSONObject item = elements.optJSONObject(id);
            JSONObject created = item == null ? null : item.optJSONObject("created");
            if (created == null || item.optBoolean("deleted")) continue;
            any = true;
            maxHeight = Math.max(maxHeight, Math.min(1200, created.optInt("y", 24) + created.optInt("height", 72) + 24));
            View view = createNativeElementView(id, item, false);
            if (view == null) continue;
            FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                    dp(Math.max(24, Math.min(1000, created.optInt("width", 220)))),
                    dp(Math.max(24, Math.min(1000, created.optInt("height", 72)))),
                    Gravity.TOP | Gravity.LEFT);
            params.leftMargin = dp(created.optInt("x", 24));
            params.topMargin = dp(created.optInt("y", 24));
            layout.addView(view, params);
            view.setVisibility(item.optBoolean("hidden") ? View.GONE : View.VISIBLE);
            nativeHomeElementViews.put(id, view);
            if (item.optBoolean("countdown") && view instanceof TextView) {
                startNativeCountdown(id, item, (TextView) view);
            }
        }
        if (any) {
            layout.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(maxHeight)));
            addCard(layout);
        }
    }

    private void startNativeCountdown(String id, JSONObject item, TextView view) {
        String endValue = item.optString("countdownEnd", "");
        if (endValue.isEmpty()) return;
        final long endMillis;
        try {
            endMillis = Instant.parse(endValue).toEpochMilli();
        } catch (Exception error) {
            view.setText("Nieprawidłowa data odliczania");
            return;
        }
        JSONObject created = item.optJSONObject("created");
        String label = created == null ? "" : created.optString("text", "").trim();
        long remaining = Math.max(0L, endMillis - System.currentTimeMillis());
        view.setText(countdownLabel(label, remaining));
        CountDownTimer timer = new CountDownTimer(remaining, 1000L) {
            @Override public void onTick(long millisUntilFinished) {
                view.setText(countdownLabel(label, millisUntilFinished));
            }
            @Override public void onFinish() {
                view.setText(countdownLabel(label, 0L));
                nativeCountdownTimers.remove(id);
            }
        };
        nativeCountdownTimers.put(id, timer);
        timer.start();
    }

    private String countdownLabel(String label, long remainingMillis) {
        long seconds = Math.max(0L, remainingMillis / 1000L);
        long days = seconds / 86400L;
        long hours = (seconds % 86400L) / 3600L;
        long minutes = (seconds % 3600L) / 60L;
        long rest = seconds % 60L;
        String clock = String.format(Locale.ROOT, "%02d:%02d:%02d", hours, minutes, rest);
        String value = days > 0 ? days + "d " + clock : clock;
        return label.isEmpty() ? value : label + "  " + value;
    }

    private void performNativeElementAction(String elementId, JSONObject element, String href) {
        View sourceView = nativeHomeElementViews.get(elementId);
        String clickAnimation = element == null ? "none" : element.optString("clickAnimation", "press");
        if (sourceView != null && !"none".equals(clickAnimation)) {
            float scale = "pulse".equals(clickAnimation) ? 1.06f : 0.94f;
            sourceView.animate().scaleX(scale).scaleY(scale).setDuration(85).withEndAction(() ->
                    sourceView.animate().scaleX(1f).scaleY(1f).setDuration(105).start()).start();
        }
        String action = element == null ? "" : element.optString("action", "");
        String targetId = element == null ? "" : element.optString("targetId", "");
        if (!"open".equals(action) && !"close".equals(action) && !"toggle".equals(action)) {
            openNativeHref(href);
            return;
        }
        if (targetId.isEmpty() || targetId.equals(elementId)) {
            Toast.makeText(this, "Przycisk nie ma prawidłowo wskazanego elementu docelowego.", Toast.LENGTH_SHORT).show();
            return;
        }
        JSONObject target = nativeHomeElements.optJSONObject(targetId);
        if (target == null || target.optJSONObject("created") == null || target.optBoolean("deleted")) {
            Toast.makeText(this, "Nie znaleziono elementu docelowego: " + targetId, Toast.LENGTH_SHORT).show();
            return;
        }
        boolean currentlyHidden = target.optBoolean("hidden");
        boolean hide = "close".equals(action) || ("toggle".equals(action) && !currentlyHidden);
        try {
            target.put("hidden", hide);
            View targetView = nativeHomeElementViews.get(targetId);
            if (targetView != null) {
                targetView.setVisibility(hide ? View.GONE : View.VISIBLE);
                if (!hide) {
                    String animation = element.optString("openAnimation", "fade");
                    if (!"none".equals(animation)) {
                        targetView.setAlpha("zoom".equals(animation) ? 0.75f : 0f);
                        targetView.animate().alpha(1f).setDuration("slide-up".equals(animation) ? 240 : 180).start();
                    }
                }
            }
        } catch (JSONException error) {
            Toast.makeText(this, "Nie udało się zmienić widoczności elementu.", Toast.LENGTH_SHORT).show();
        }
    }

    private void openNativeHref(String href) {
        if (href == null || href.trim().isEmpty()) return;
        String path = href.trim();
        if (path.startsWith("/")) {
            if (path.startsWith("/connect") || path.startsWith("/brawl-stars")) openSection("connect");
            else if (path.startsWith("/missions")) openSection("missions");
            else if (path.startsWith("/achievements")) openSection("achievements");
            else if (path.startsWith("/rewards") || path.startsWith("/drops")) openSection("rewards");
            else if (path.startsWith("/market")) openSection("market");
            else if (path.startsWith("/wallet") || path.startsWith("/brawlcoins")) openSection("wallet");
            else if (path.startsWith("/inventory")) openSection("inventory");
            else if (path.startsWith("/profile")) openSection("profile");
            else if (path.startsWith("/rankings")) openSection("rankings");
            else if (path.startsWith("/friends")) openSection("friends");
            else if (path.startsWith("/seasons") || path.startsWith("/season-pass")) openSection("seasons");
            else if (path.startsWith("/favorites")) openSection("favorites");
            else if (path.startsWith("/reports")) openSection("reports");
            else if (path.startsWith("/analytics") || path.startsWith("/stats")) openSection("analytics");
            else if (path.startsWith("/admin/testers")) openSection("admin-testers");
            else if (path.startsWith("/admin/screen-lock")) openSection("admin-screen-lock");
            else if (path.startsWith("/admin/seasons")) openSection("admin-seasons");
            else if (path.startsWith("/admin/market")) openSection("admin-market");
            else if (path.startsWith("/admin/rewards")) openSection("admin-rewards");
            else if (path.startsWith("/admin")) openSection("admin");
            else openSection("home");
        } else {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(path)));
            } catch (Exception error) {
                Toast.makeText(this, "Nie można otworzyć tego adresu.", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == SAVE_DATA_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) writeDataExport(data.getData());
            else pendingExportJson = null;
            return;
        }
        if ((requestCode != PICK_NATIVE_IMAGE && requestCode != PICK_SCREEN_LOCK_IMAGE &&
                requestCode != PICK_REWARD_IMAGE && requestCode != PICK_SITE_ASSET_IMAGE &&
                requestCode != PICK_SEASON_ASSET_IMAGE && requestCode != PICK_BRAWLER_ASSET_IMAGE) ||
                resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try (InputStream input = getContentResolver().openInputStream(uri);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IOException("Nie można odczytać wybranego pliku.");
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if ((requestCode == PICK_REWARD_IMAGE || requestCode == PICK_SITE_ASSET_IMAGE) && total > 900000) {
                    throw new IOException("Grafika jest za duża. Wybierz obraz do 900 KB.");
                }
                if (requestCode == PICK_BRAWLER_ASSET_IMAGE && total > 900000) {
                    throw new IOException("Grafika Brawlera jest za duża. Wybierz obraz do 900 KB.");
                }
                if (requestCode == PICK_SEASON_ASSET_IMAGE && total > 5000000) {
                    throw new IOException("Obraz jest za duży do konwersji. Maksymalny rozmiar wejściowy to 5 MB.");
                }
                if (requestCode == PICK_SCREEN_LOCK_IMAGE && total > 1800000) {
                    throw new IOException("Grafika blokady jest za duża. Wybierz obraz do 1,8 MB, aby zmieścić się w limicie serwera.");
                }
                if (total > 2500000) throw new IOException("Grafika jest za duża. Maksymalny rozmiar to 2,5 MB.");
                output.write(buffer, 0, read);
            }
            if (requestCode == PICK_SEASON_ASSET_IMAGE) {
                Bitmap bitmap = BitmapFactory.decodeByteArray(output.toByteArray(), 0, output.size());
                if (bitmap == null) throw new IOException("Nie udało się odczytać obrazu.");
                ByteArrayOutputStream webpOutput = new ByteArrayOutputStream();
                if (!bitmap.compress(Bitmap.CompressFormat.WEBP, 86, webpOutput)) {
                    throw new IOException("Nie udało się przekonwertować obrazu do WebP.");
                }
                if (webpOutput.size() > 700000) {
                    throw new IOException("Grafika WebP przekracza limit serwera. Wybierz mniejszy obraz.");
                }
                String webp = "data:image/webp;base64," + Base64.encodeToString(webpOutput.toByteArray(), Base64.NO_WRAP);
                String assetName = pendingSeasonAssetName;
                pendingSeasonAssetName = null;
                saveSeasonAssetImage(assetName, webp);
                return;
            }
            String mime = getContentResolver().getType(uri);
            if ((requestCode == PICK_REWARD_IMAGE || requestCode == PICK_SITE_ASSET_IMAGE || requestCode == PICK_BRAWLER_ASSET_IMAGE) &&
                    !"image/png".equals(mime) && !"image/jpeg".equals(mime) && !"image/webp".equals(mime)) {
                throw new IOException("Grafiki nagród muszą być w formacie PNG, JPEG lub WebP.");
            }
            if (!"image/png".equals(mime) && !"image/jpeg".equals(mime) &&
                    !"image/webp".equals(mime) && !"image/gif".equals(mime)) mime = "image/jpeg";
            String image = "data:" + mime + ";base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP);
            if (requestCode == PICK_SCREEN_LOCK_IMAGE) {
                pendingScreenLockImageDataUri = image;
                if (screenLockImagePreview != null) {
                    Bitmap bitmap = BitmapFactory.decodeByteArray(output.toByteArray(), 0, output.size());
                    if (bitmap != null) screenLockImagePreview.setImageBitmap(bitmap);
                }
                Toast.makeText(this, "Grafika blokady wybrana. Zapisz ustawienia, aby ją opublikować.", Toast.LENGTH_SHORT).show();
                return;
            }
            if (requestCode == PICK_SITE_ASSET_IMAGE) {
                String assetKey = pendingSiteAssetKey;
                pendingSiteAssetKey = null;
                saveSiteAsset(assetKey, image);
                return;
            }
            if (requestCode == PICK_BRAWLER_ASSET_IMAGE) {
                String assetKey = pendingBrawlerAssetKey;
                String emoji = pendingBrawlerEmoji;
                String label = pendingBrawlerLabel;
                pendingBrawlerAssetKey = null;
                pendingBrawlerEmoji = "";
                pendingBrawlerLabel = "";
                saveBrawlerAsset(assetKey, emoji, label, image);
                return;
            }
            if (requestCode == PICK_REWARD_IMAGE) {
                String rewardId = pendingRewardItemId;
                String rewardEmoji = pendingRewardEmoji;
                String rewardLabel = pendingRewardLabel;
                pendingRewardItemId = null;
                pendingRewardEmoji = "🎁";
                pendingRewardLabel = "";
                saveRewardAsset(rewardId, rewardEmoji, rewardLabel, image);
                return;
            }
            JSONObject item = nativeEditorElements.optJSONObject(selectedNativeElementId);
            JSONObject created = item == null ? null : item.optJSONObject("created");
            if (created == null) throw new IOException("Najpierw zaznacz element obrazu.");
            created.put("image", image);
            item.put("image", image);
            renderNativeEditor(nativeEditorElements);
            saveNativeEditor();
        } catch (Exception error) {
            Toast.makeText(this, "Błąd grafiki: " + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void signOut() {
        io.execute(() -> {
            try { api.post("/api/auth/sign-out", new JSONObject()); } catch (Exception ignored) { }
            api.clearSession();
            runOnUiThread(() -> {
                currentMe = new JSONObject();
                showLogin("Wylogowano z BrawlDaily.");
            });
        });
    }

    private void setStatus(String message) {
        if (statusLine != null) statusLine.setText(message);
    }

    @Override protected void onDestroy() {
        super.onDestroy();
        for (CountDownTimer timer : nativeCountdownTimers.values()) timer.cancel();
        nativeCountdownTimers.clear();
        io.shutdownNow();
    }
}
