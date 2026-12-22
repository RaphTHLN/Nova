package com.nova.launcher;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Paint;

import org.json.JSONArray;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Collections;

/** Photos envoyées depuis un téléphone, rangées comme public/backgrounds : l'image, blur/ et thumb/. */
class Photos {
    private static final int MAX_PHOTOS = 60;
    private static final int MAX_SIDE = 4096;
    private static final String ID = "photo\\d+";
    private static final String[] FOLDERS = {"", "blur", "thumb"};

    /** Identifiants, la plus récente d'abord. */
    static JSONArray list(Context context) {
        JSONArray ids = new JSONArray();
        String[] names = root(context).list((dir, name) -> name.matches(ID + "\\.jpg"));
        if (names == null) return ids;
        Arrays.sort(names, Collections.reverseOrder());
        for (String name : names) ids.put(name.substring(0, name.length() - 4));
        return ids;
    }

    /** path : « photo123.jpg », « blur/photo123.jpg » ou « thumb/photo123.jpg ». */
    static InputStream open(Context context, String path) throws FileNotFoundException {
        if (!path.matches("((blur|thumb)/)?" + ID + "\\.jpg")) throw new FileNotFoundException(path);
        return new FileInputStream(new File(root(context), path));
    }

    static void delete(Context context, String id) {
        if (!id.matches(ID)) return;
        for (String folder : FOLDERS) new File(new File(root(context), folder), id + ".jpg").delete();
    }

    /** Une photo à la fois : en mémoire, une image Full HD pèse 8 Mo. */
    static synchronized void save(Context context, byte[] jpeg) throws IOException {
        if (list(context).length() >= MAX_PHOTOS) throw new IOException(MAX_PHOTOS + " photos au maximum, supprimes-en sur la télé");
        BitmapFactory.Options size = new BitmapFactory.Options();
        size.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length, size);
        boolean valid = "image/jpeg".equals(size.outMimeType) && Math.max(size.outWidth, size.outHeight) <= MAX_SIDE;
        Bitmap photo = valid ? BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length) : null;
        if (photo == null) throw new IOException("Photo illisible");

        String name = "photo" + System.currentTimeMillis() + ".jpg";
        File root = root(context);
        write(blur(photo, 480, 270, 4, 1), new File(root, "blur/" + name));
        write(Bitmap.createScaledBitmap(photo, 280, 158, true), new File(root, "thumb/" + name));
        // La liste ne regarde que ce fichier : écrit en dernier et renommé, il n'apparaît que complet.
        File temporary = new File(root, "envoi.tmp");
        write(photo, temporary);
        if (!temporary.renameTo(new File(root, name))) throw new IOException("Enregistrement impossible");
    }

    /** Flou lisse : réduit puis agrandit par paliers de 2. */
    static Bitmap blur(Bitmap image, int width, int height, int steps, float brightness) {
        Bitmap blur = image.copy(Bitmap.Config.ARGB_8888, false);
        for (int i = 0; i <= steps; i++) blur = Bitmap.createScaledBitmap(blur, width >> i, height >> i, true);
        for (int i = steps - 1; i >= 0; i--) blur = Bitmap.createScaledBitmap(blur, width >> i, height >> i, true);
        ColorMatrix colors = new ColorMatrix();
        colors.setSaturation(1.3f);
        ColorMatrix scale = new ColorMatrix();
        scale.setScale(brightness, brightness, brightness, 1);
        colors.postConcat(scale);
        Paint paint = new Paint();
        paint.setColorFilter(new ColorMatrixColorFilter(colors));
        Bitmap result = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        new Canvas(result).drawBitmap(blur, 0, 0, paint);
        return result;
    }

    private static void write(Bitmap bitmap, File file) throws IOException {
        try (FileOutputStream out = new FileOutputStream(file)) {
            if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 88, out)) throw new IOException("Enregistrement impossible");
        }
    }

    private static File root(Context context) {
        File root = new File(context.getFilesDir(), "photos");
        for (String folder : FOLDERS) new File(root, folder).mkdirs();
        return root;
    }
}
