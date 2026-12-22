package com.nova.launcher;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.provider.Settings;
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
import java.io.InputStream;
import java.util.Collections;
import java.util.List;

/** L'interface web de Nova et son pont natif, pour l'accueil comme pour l'écran de veille. */
public class NovaWeb extends WebView {
    private static final String HOST = "nova.invalid";

    private final Runnable onCrash;
    private PhotoServer photoServer;

    public NovaWeb(Context context, String query, Runnable onCrash) {
        super(context);
        this.onCrash = onCrash;
        setBackgroundColor(0xFF000000);
        getSettings().setJavaScriptEnabled(true);
        getSettings().setDomStorageEnabled(true);
        getSettings().setUseWideViewPort(true);
        getSettings().setLoadWithOverviewMode(true);
        setWebViewClient(new Client());
        addJavascriptInterface(new Bridge(), "NovaTv");
        loadUrl("https://" + HOST + "/" + query);
    }

    @Override
    public void destroy() {
        stopPhotoServer();
        super.destroy();
    }

    private synchronized String startPhotoServer() {
        stopPhotoServer();
        try {
            photoServer = new PhotoServer(getContext());
            return photoServer.url();
        } catch (IOException e) {
            return "";
        }
    }

    private synchronized void stopPhotoServer() {
        if (photoServer != null) photoServer.close();
        photoServer = null;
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
                if (path.startsWith("poster/")) {
                    InputStream poster = WatchNext.poster(getContext(), Long.parseLong(path.substring(7)));
                    return new WebResourceResponse("image/*", null, poster);
                }
                if (path.startsWith("photos/")) {
                    return new WebResourceResponse("image/jpeg", null, Photos.open(getContext(), path.substring(7)));
                }
                if (path.startsWith("banner/")) return image(banner(path.substring(7)));
                if (path.startsWith("art/") || path.startsWith("ambiance/")) {
                    MediaController player = player();
                    Bitmap art = player == null ? null : art(player.getMetadata());
                    if (art == null) throw new IOException("no art");
                    return image(path.startsWith("art/") ? art : ambiance(art));
                }
                String type = MimeTypeMap.getSingleton()
                        .getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(path));
                return new WebResourceResponse(type, null, getContext().getAssets().open("www/" + path));
            } catch (IOException | PackageManager.NameNotFoundException | NumberFormatException | SecurityException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                        Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }

        /** Quand la télé manque de mémoire, Android tue le rendu : on relance au lieu de planter. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            onCrash.run();
            return true;
        }
    }

    private static WebResourceResponse image(Bitmap bitmap) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        return new WebResourceResponse("image/png", null, new ByteArrayInputStream(out.toByteArray()));
    }

    private Bitmap banner(String pkg) throws PackageManager.NameNotFoundException {
        PackageManager pm = getContext().getPackageManager();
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
        return Photos.blur(art, 512, 512, 6, 0.6f);
    }

    private static boolean isIn(MediaController c, int wanted) {
        return c.getPlaybackState() != null && c.getPlaybackState().getState() == wanted;
    }

    /** Le lecteur en cours, sinon le premier en pause, sinon null. */
    private MediaController player() {
        List<MediaController> sessions;
        try {
            sessions = getContext().getSystemService(MediaSessionManager.class)
                    .getActiveSessions(new ComponentName(getContext(), MediaAccess.class));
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
            PackageManager pm = getContext().getPackageManager();
            List<ResolveInfo> found = pm.queryIntentActivities(
                    new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER), 0);
            Collections.sort(found, new ResolveInfo.DisplayNameComparator(pm));
            JSONArray apps = new JSONArray();
            for (ResolveInfo app : found) {
                String pkg = app.activityInfo.packageName;
                if (pkg.equals(getContext().getPackageName())) continue;
                apps.put(new JSONObject().put("id", pkg).put("name", app.loadLabel(pm).toString()));
            }
            return apps.toString();
        }

        @JavascriptInterface
        public void launch(String pkg) {
            Intent intent = getContext().getPackageManager().getLeanbackLaunchIntentForPackage(pkg);
            if (intent != null) getContext().startActivity(intent);
        }

        @JavascriptInterface
        public void openSettings(String action) {
            try {
                getContext().startActivity(new Intent("android.settings." + action));
            } catch (ActivityNotFoundException | SecurityException e) {
                getContext().startActivity(new Intent(Settings.ACTION_SETTINGS)); // écran absent sur cette télé
            }
        }

        @JavascriptInterface
        public void appInfo(String pkg) {
            getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", pkg, null)));
        }

        /** Films et séries commencés, tels que les applis les partagent avec Android. */
        @JavascriptInterface
        public String getWatchNext() throws JSONException {
            return WatchNext.list(getContext()).toString();
        }

        /** Demande l'accès une fois ; Android ignore l'appel après deux refus. */
        @JavascriptInterface
        public void askWatchNext() {
            if (getContext() instanceof Activity && !WatchNext.isAllowed(getContext())) {
                ((Activity) getContext()).requestPermissions(new String[]{WatchNext.PERMISSION}, 0);
            }
        }

        @JavascriptInterface
        public void openWatchNext(String id) {
            WatchNext.open(getContext(), Long.parseLong(id));
        }

        @JavascriptInterface
        public int getScreensaver() {
            return Screensaver.getMinutes(getContext());
        }

        @JavascriptInterface
        public void setScreensaver(int minutes) {
            Screensaver.setMinutes(getContext(), minutes);
        }

        @JavascriptInterface
        public void installUpdate(String url) {
            Updater.install(getContext(), url);
        }

        @JavascriptInterface
        public String getPhotos() {
            return Photos.list(getContext()).toString();
        }

        @JavascriptInterface
        public void deletePhoto(String id) {
            Photos.delete(getContext(), id);
        }

        /** Adresse à ouvrir sur le téléphone, vide sans réseau local. */
        @JavascriptInterface
        public String startPhotoServer() {
            return NovaWeb.this.startPhotoServer();
        }

        @JavascriptInterface
        public void stopPhotoServer() {
            NovaWeb.this.stopPhotoServer();
        }

        @JavascriptInterface
        public String version() throws PackageManager.NameNotFoundException {
            return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
        }

        @JavascriptInterface
        public String getTrack() throws JSONException {
            MediaController player = player();
            if (player == null) return "{\"playing\":false}";
            MediaMetadata meta = player.getMetadata();
            PlaybackState state = player.getPlaybackState();
            if (meta == null || state == null) return "{\"playing\":false}";
            boolean paused = state.getState() != PlaybackState.STATE_PLAYING;
            CharSequence title = meta.getDescription().getTitle();
            CharSequence artist = meta.getDescription().getSubtitle();
            JSONObject track = new JSONObject()
                    .put("playing", true)
                    .put("paused", paused)
                    .put("title", String.valueOf(title))
                    .put("artist", artist == null ? "" : artist.toString());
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
