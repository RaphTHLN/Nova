package com.nova.launcher;

import android.content.ActivityNotFoundException;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.tv.TvContract.WatchNextPrograms;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.FileNotFoundException;
import java.io.InputStream;
import java.net.URISyntaxException;

/** « Continuer à regarder » : la liste commune qu'Android tient à jour pour les applis. */
class WatchNext {
    static final String PERMISSION = "android.permission.READ_TV_LISTINGS";
    private static final int MAX = 6;

    static boolean isAllowed(Context context) {
        return context.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED;
    }

    static JSONArray list(Context context) throws JSONException {
        JSONArray programs = new JSONArray();
        if (!isAllowed(context)) return programs;
        try (Cursor c = context.getContentResolver().query(WatchNextPrograms.CONTENT_URI, null, null, null,
                WatchNextPrograms.COLUMN_LAST_ENGAGEMENT_TIME_UTC_MILLIS + " DESC")) {
            while (c != null && c.moveToNext() && programs.length() < MAX) {
                String title = text(c, WatchNextPrograms.COLUMN_TITLE);
                if (title == null || text(c, WatchNextPrograms.COLUMN_INTENT_URI) == null) continue;
                if ("0".equals(text(c, WatchNextPrograms.COLUMN_BROWSABLE))) continue; // retiré par l'utilisateur
                String id = text(c, WatchNextPrograms._ID);
                String image = text(c, WatchNextPrograms.COLUMN_POSTER_ART_URI);
                if (image == null) image = text(c, WatchNextPrograms.COLUMN_THUMBNAIL_URI);
                long duration = number(c, WatchNextPrograms.COLUMN_DURATION_MILLIS);
                long position = number(c, WatchNextPrograms.COLUMN_LAST_PLAYBACK_POSITION_MILLIS);
                programs.put(new JSONObject()
                        .put("id", id)
                        .put("title", title)
                        .put("episode", text(c, WatchNextPrograms.COLUMN_EPISODE_TITLE))
                        .put("image", image == null || image.startsWith("https:") ? image : "/poster/" + id)
                        .put("progress", duration > 0 ? Math.min(1, (double) position / duration) : 0));
            }
        }
        return programs;
    }

    /** Affiche fournie par une appli sous forme de content://, illisible directement par la page. */
    static InputStream poster(Context context, long id) throws FileNotFoundException {
        String image = column(context, id, WatchNextPrograms.COLUMN_POSTER_ART_URI);
        if (image == null) image = column(context, id, WatchNextPrograms.COLUMN_THUMBNAIL_URI);
        if (image == null || !(image.startsWith("content:") || image.startsWith("android.resource:"))) {
            throw new FileNotFoundException(image);
        }
        return context.getContentResolver().openInputStream(Uri.parse(image));
    }

    static void open(Context context, long id) {
        String uri = column(context, id, WatchNextPrograms.COLUMN_INTENT_URI);
        String pkg = column(context, id, WatchNextPrograms.COLUMN_PACKAGE_NAME);
        if (uri == null || pkg == null) return;
        try {
            // Intent fourni par une autre appli : il ne doit pouvoir ouvrir qu'elle-même.
            Intent intent = Intent.parseUri(uri, Intent.URI_INTENT_SCHEME);
            intent.setSelector(null);
            intent.setPackage(pkg);
            if (intent.getComponent() != null && !pkg.equals(intent.getComponent().getPackageName())) return;
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (URISyntaxException | ActivityNotFoundException | SecurityException e) {
            Intent app = context.getPackageManager().getLeanbackLaunchIntentForPackage(pkg);
            if (app != null) context.startActivity(app);
        }
    }

    private static String column(Context context, long id, String name) {
        if (!isAllowed(context)) return null;
        Uri uri = ContentUris.withAppendedId(WatchNextPrograms.CONTENT_URI, id);
        try (Cursor c = context.getContentResolver().query(uri, null, null, null, null)) {
            return c != null && c.moveToFirst() ? text(c, name) : null;
        }
    }

    private static String text(Cursor c, String name) {
        int index = c.getColumnIndex(name);
        return index < 0 ? null : c.getString(index);
    }

    private static long number(Cursor c, String name) {
        int index = c.getColumnIndex(name);
        return index < 0 ? 0 : c.getLong(index);
    }
}
