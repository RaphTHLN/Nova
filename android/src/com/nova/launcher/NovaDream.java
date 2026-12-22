package com.nova.launcher;

import android.service.dreams.DreamService;

/** Écran de veille : la même interface, ouverte sur sa page « veille ». N'importe quelle touche le ferme. */
public class NovaDream extends DreamService {
    private NovaWeb web;

    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setFullscreen(true);
        web = new NovaWeb(this, "?veille", this::finish);
        setContentView(web);
    }

    @Override
    public void onDetachedFromWindow() {
        web.destroy();
        super.onDetachedFromWindow();
    }
}
