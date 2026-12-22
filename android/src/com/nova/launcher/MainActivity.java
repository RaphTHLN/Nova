package com.nova.launcher;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.List;

public class MainActivity extends Activity {
    private static final String HOST = "nova.invalid";

    private WebView web;
    private boolean longPress;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setUseWideViewPort(true);
        web.getSettings().setLoadWithOverviewMode(true);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Bridge(), "NovaTv");
        setContentView(web);
        web.loadUrl("https://" + HOST + "/");
        web.requestFocus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** La WebView ne signale pas les appuis longs sur OK : on les envoie à la page sous le nom ContextMenu. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() > 0) {
                if (event.getRepeatCount() == 1) sendKey("ContextMenu");
                longPress = true;
                return true;
            }
            if (event.getAction() == KeyEvent.ACTION_UP && longPress) {
                longPress = false;
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    /** Bouton Accueil alors que Nova est déjà affiché. */
    @Override
    protected void onNewIntent(Intent intent) {
        sendKey("BrowserHome");
    }

    /** Un écran d'accueil ne se ferme pas : Retour ne sert que dans les paramètres. */
    @Override
    public void onBackPressed() {
        sendKey("Escape");
    }

    private void sendKey(String key) {
        web.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'" + key + "'}))", null);
    }

    private class Client extends WebViewClient {
        /** La page a accès au pont natif : elle ne doit jamais naviguer ailleurs. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !HOST.equals(request.getUrl().getHost());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            String path = url.getPath().substring(1);
            if (path.isEmpty()) path = "index.html";
            try {
                if (path.startsWith("banner/")) return image(banner(path.substring(7)));
                if (path.startsWith("art/") || path.startsWith("ambiance/")) {
                    MediaController player = player();
                    Bitmap art = player == null ? null : art(player.getMetadata());
                    if (art == null) throw new IOException("no art");
                    return image(path.startsWith("art/") ? art : ambiance(art));
                }
                String type = MimeTypeMap.getSingleton()
                        .getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(path));
                return new WebResourceResponse(type, null, getAssets().open("www/" + path));
            } catch (IOException | PackageManager.NameNotFoundException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                        Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }

        /** Quand la télé manque de mémoire, Android tue le rendu : on relance au lieu de planter. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }

    private static WebResourceResponse image(Bitmap bitmap) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        return new WebResourceResponse("image/png", null, new ByteArrayInputStream(out.toByteArray()));
    }

    private Bitmap banner(String pkg) throws PackageManager.NameNotFoundException {
        PackageManager pm = getPackageManager();
        Intent launch = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (launch == null) throw new PackageManager.NameNotFoundException(pkg);
        Drawable drawable = pm.getActivityBanner(launch);
        if (drawable == null) drawable = pm.getApplicationBanner(pkg);
        boolean isBanner = drawable != null;
        if (!isBanner) drawable = pm.getApplicationIcon(pkg);
        Bitmap bitmap = Bitmap.createBitmap(320, 180, Bitmap.Config.ARGB_8888);
        if (isBanner) drawable.setBounds(0, 0, 320, 180);
        else drawable.setBounds(100, 30, 220, 150);
        drawable.draw(new Canvas(bitmap));
        return bitmap;
    }

    private static Bitmap art(MediaMetadata meta) {
        if (meta == null) return null;
        Bitmap art = meta.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
        if (art == null) art = meta.getBitmap(MediaMetadata.METADATA_KEY_ART);
        return art != null ? art : meta.getDescription().getIconBitmap();
    }

    /** Fond flouté aux couleurs de la pochette, calculé une fois : un flou CSS plein écran rame sur la télé. */
    private static Bitmap ambiance(Bitmap art) {
        Bitmap blur = art.copy(Bitmap.Config.ARGB_8888, false);
        // Réduire puis agrandir par paliers de 2 donne un flou lisse.
        for (int size = 256; size >= 8; size /= 2) blur = Bitmap.createScaledBitmap(blur, size, size, true);
        for (int size = 16; size <= 512; size *= 2) blur = Bitmap.createScaledBitmap(blur, size, size, true);
        ColorMatrix colors = new ColorMatrix();
        colors.setSaturation(1.3f);
        ColorMatrix darken = new ColorMatrix();
        darken.setScale(0.6f, 0.6f, 0.6f, 1);
        colors.postConcat(darken);
        Paint paint = new Paint();
        paint.setColorFilter(new ColorMatrixColorFilter(colors));
        Bitmap result = Bitmap.createBitmap(512, 512, Bitmap.Config.ARGB_8888);
        new Canvas(result).drawBitmap(blur, 0, 0, paint);
        return result;
    }

    private static boolean isIn(MediaController c, int wanted) {
        return c.getPlaybackState() != null && c.getPlaybackState().getState() == wanted;
    }

    /** Le lecteur en cours, sinon le premier en pause, sinon null. */
    private MediaController player() {
        List<MediaController> sessions;
        try {
            sessions = getSystemService(MediaSessionManager.class)
                    .getActiveSessions(new ComponentName(this, MediaAccess.class));
        } catch (SecurityException e) {
            return null; // accès aux notifications non accordé
        }
        MediaController paused = null;
        for (MediaController c : sessions) {
            MediaMetadata meta = c.getMetadata();
            if (meta == null || meta.getDescription().getTitle() == null) continue;
            if (isIn(c, PlaybackState.STATE_PLAYING)) return c;
            if (paused == null && isIn(c, PlaybackState.STATE_PAUSED)) paused = c;
        }
        return paused;
    }

    /** Appelé depuis src/tv.ts. */
    private class Bridge {
        @JavascriptInterface
        public String getApps() throws JSONException {
            PackageManager pm = getPackageManager();
            List<ResolveInfo> found = pm.queryIntentActivities(
                    new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER), 0);
            Collections.sort(found, new ResolveInfo.DisplayNameComparator(pm));
            JSONArray apps = new JSONArray();
            for (ResolveInfo app : found) {
                String pkg = app.activityInfo.packageName;
                if (pkg.equals(getPackageName())) continue;
                apps.put(new JSONObject().put("id", pkg).put("name", app.loadLabel(pm).toString()));
            }
            return apps.toString();
        }

        @JavascriptInterface
        public void launch(String pkg) {
            Intent intent = getPackageManager().getLeanbackLaunchIntentForPackage(pkg);
            if (intent != null) startActivity(intent);
        }

        @JavascriptInterface
        public void openSettings(String action) {
            try {
                startActivity(new Intent("android.settings." + action));
            } catch (ActivityNotFoundException | SecurityException e) {
                startActivity(new Intent(Settings.ACTION_SETTINGS)); // écran absent sur cette télé
            }
        }

        @JavascriptInterface
        public void appInfo(String pkg) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", pkg, null)));
        }

        @JavascriptInterface
        public String version() throws PackageManager.NameNotFoundException {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        }

        @JavascriptInterface
        public String getTrack() throws JSONException {
            MediaController player = player();
            if (player == null) return "{\"playing\":false}";
            MediaMetadata meta = player.getMetadata();
            PlaybackState state = player.getPlaybackState();
            if (meta == null || state == null) return "{\"playing\":false}";
            boolean paused = state.getState() != PlaybackState.STATE_PLAYING;
            long position = state.getPosition();
            if (!paused) {
                position += (long) ((SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime())
                        * state.getPlaybackSpeed());
            }
            CharSequence title = meta.getDescription().getTitle();
            CharSequence artist = meta.getDescription().getSubtitle();
            JSONObject track = new JSONObject()
                    .put("playing", true)
                    .put("paused", paused)
                    .put("title", String.valueOf(title))
                    .put("artist", artist == null ? "" : artist.toString())
                    .put("progress_ms", position)
                    .put("duration_ms", Math.max(0, meta.getLong(MediaMetadata.METADATA_KEY_DURATION)));
            if (art(meta) != null) {
                // L'URL change avec le morceau, pour que la WebView recharge la pochette ;
                // un hash, car une apostrophe ou une parenthèse casserait url(...) en CSS.
                String key = Integer.toHexString((title + "-" + artist).hashCode());
                track.put("album_image", "/art/" + key).put("ambiance_image", "/ambiance/" + key);
            }
            return track.toString();
        }

        @JavascriptInterface
        public void media(String action) {
            MediaController player = player();
            if (player == null) return;
            MediaController.TransportControls controls = player.getTransportControls();
            switch (action) {
                case "toggle":
                    if (isIn(player, PlaybackState.STATE_PLAYING)) controls.pause();
                    else controls.play();
                    break;
                case "next":
                    controls.skipToNext();
                    break;
                case "previous":
                    controls.skipToPrevious();
                    break;
            }
        }
    }
}
