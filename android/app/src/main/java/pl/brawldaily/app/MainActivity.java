package pl.brawldaily.app;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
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

    private static final class Module {
        final String id, title, route;
        Module(String id, String title, String route) {
            this.id = id;
            this.title = title;
            this.route = route;
        }
    }

    private final Module[] modules = new Module[] {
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
        new Module("admin", "Panel administratora", "/api/admin")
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
                        openSection("home");
                    } else showLogin(null);
                });
            } catch (Exception error) {
                runOnUiThread(() -> showLogin("Nie udało się połączyć. Sprawdź internet i spróbuj ponownie."));
            }
        });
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
        TextView note = text("Logowanie korzysta z istniejącego systemu kont BrawlDaily.", 11, MUTED, false);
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
                    openSection("home");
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
        if ("admin".equals(id) && !currentMe.optBoolean("isAdmin")) {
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

        JSONObject user = me.optJSONObject("user");
        JSONObject profile = me.optJSONObject("profile");
        String display = profile == null
                ? (user == null ? "Graczu" : user.optString("name", "Graczu"))
                : profile.optString("display_name", "Graczu");
        addMetric("Cześć, " + display, "Twoje konto jest połączone z BrawlDaily.",
                "Dane profilu są wczytywane z dotychczasowego konta.");
        addMetric("Saldo BrawlCoins", me.optString("balance", "0") + " BC",
                "Otwórz portfel, aby zobaczyć pełną historię.");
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
                if ("missions".equals(module.id) || "achievements".equals(module.id) || "admin".equals(module.id)) {
                    catalog = api.get("/api/native/catalog");
                }
                JSONObject finalCatalog = catalog;
                runOnUiThread(() -> {
                    pageContent.removeAllViews();
                    if ("market".equals(module.id)) renderMarket(data);
                    else if ("missions".equals(module.id)) renderMissions(data, finalCatalog);
                    else if ("achievements".equals(module.id)) renderAchievements(data, finalCatalog);
                    else if ("wallet".equals(module.id)) renderWallet(data);
                    else if ("rewards".equals(module.id)) renderRewards(data);
                    else if ("inventory".equals(module.id)) renderInventory(data);
                    else if ("admin".equals(module.id)) renderAdmin(data, finalCatalog);
                    else renderJson(data, module.title);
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

    private void renderMarket(JSONObject data) {
        pageContent.removeAllViews();
        addMetric("Dostępne BrawlCoins", data.optString("balance", "0") + " BC",
                "Saldo pochodzi z istniejącej księgi transakcji.");
        JSONArray items = data.optJSONArray("items");
        if (items == null || items.length() == 0) {
            renderJson(data, "Market");
            return;
        }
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
            if ("admin".equals(module.id) && !currentMe.optBoolean("isAdmin")) continue;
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

    private void loadEditor() {
        if (!currentMe.optBoolean("isAdmin")) {
            addTextCard("Brak uprawnień administratora.", Color.rgb(255, 139, 139));
            return;
        }
        setStatus("Wczytywanie ustawień natywnego ekranu…");
        io.execute(() -> {
            try {
                JSONObject response = api.get("/api/site-builder?path=%2Fnative-home");
                JSONObject doc = response.optJSONObject("document");
                JSONObject elements = doc == null ? new JSONObject() : doc.optJSONObject("elements");
                if (elements == null) elements = new JSONObject();
                JSONObject values = elements;
                runOnUiThread(() -> renderNativeEditor(values));
            } catch (Exception error) {
                runOnUiThread(() -> addTextCard("Błąd wczytywania edytora: " + error.getMessage(), Color.rgb(255, 139, 139)));
            }
        });
    }

    private void renderNativeEditor(JSONObject elements) {
        pageContent.removeAllViews();
        addTextCard("Edytor natywnego ekranu startowego. Zmiany zapisują się w dotychczasowej bazie BrawlDaily.", MUTED);
        addEditorField(elements, "builder:native-home-title", "Nagłówek ekranu", "Witaj w BrawlDaily");
        addEditorField(elements, "builder:native-home-subtitle", "Opis ekranu",
                "Codzienne misje, osiągnięcia i nagrody dla graczy Brawl Stars.");
        setStatus("Edytor połączony z bazą danych.");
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
        panel.addView(actionButton("Zapisz zmianę", () -> saveEditorText(elements, id, field.getText().toString())));
        addCard(panel);
    }

    private void saveEditorText(JSONObject elements, String id, String value) {
        try {
            JSONObject item = elements.optJSONObject(id);
            if (item == null) item = new JSONObject();
            item.put("text", value);
            elements.put(id, item);
            JSONObject document = new JSONObject();
            document.put("elements", elements);
            JSONObject payload = new JSONObject();
            payload.put("path", "/native-home");
            payload.put("document", document);
            setStatus("Zapisywanie…");
            io.execute(() -> {
                try {
                    api.post("/api/site-builder", payload);
                    runOnUiThread(() -> {
                        setStatus("Zapisano ustawienia natywnego ekranu.");
                        Toast.makeText(this, "Zapisano.", Toast.LENGTH_SHORT).show();
                    });
                } catch (Exception error) {
                    runOnUiThread(() -> setStatus("Błąd zapisu: " + error.getMessage()));
                }
            });
        } catch (JSONException error) {
            setStatus("Nie udało się przygotować danych do zapisu.");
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
        io.shutdownNow();
    }
}
