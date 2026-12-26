package com.mtnakcaa.robo;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

/**
 * Robo Oyun: GitHub Pages'teki uygulamayı tam ekran WebView içinde açan ince kabuk.
 * - Uygulama verisi (ilerleme) bu uygulamanın kendi deposunda kalır.
 * - Sesler kullanıcı dokunmasını beklemeden çalabilir.
 * - Konuşma tanıma Android'in kendi tanıyıcısıyla JS'e köprülenir (RoboAndroid).
 * - Yedek dosyası İndirilenler'e kaydedilir veya paylaşılır; dosya seçici çalışır.
 */
public class MainActivity extends Activity {
    static final String URL = "https://mtnakcaa.github.io/robo-english/";
    static final String HOST = "mtnakcaa.github.io";
    static final int REQ_MIC = 7, REQ_FILE = 8;

    WebView web;
    SpeechRecognizer sr;
    ValueCallback<Uri[]> fileCb;
    PermissionRequest pendingWebPerm;
    String pendingListenLang;
    int pendingListenMax = 5;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        setContentView(web);
        hideBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " RoboOyunApp/1");

        web.addJavascriptInterface(new Bridge(), "RoboAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                // Dış bağlantılar açılmaz: çocuk uygulamadan web’e çıkamaz.
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame() && !online()) {
                    v.loadData("<html><body style='font-family:sans-serif;text-align:center;padding:40px'>"
                            + "<h2>İnternet bağlantısı yok</h2><p>Uygulama ilk açılışta internete ihtiyaç duyar. Sonra internetsiz de çalışır.</p>"
                            + "<button style='font-size:22px;padding:12px 24px' onclick='location.href=\"" + URL + "\"'>Tekrar dene</button></body></html>",
                            "text/html; charset=utf-8", "UTF-8");
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest req) {
                runOnUiThread(() -> {
                    boolean wantsMic = false;
                    for (String r : req.getResources())
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) wantsMic = true;
                    if (!wantsMic || !HOST.equals(req.getOrigin().getHost())) { req.deny(); return; }
                    if (hasMic()) req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    else { pendingWebPerm = req; askMic(); }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try { startActivityForResult(Intent.createChooser(i, "Dosya seç"), REQ_FILE); }
                catch (ActivityNotFoundException e) { fileCb = null; return false; }
                return true;
            }
        });

        if (b != null) web.restoreState(b);
        else web.loadUrl(URL);
    }

    void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f) hideBars();
    }

    boolean online() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        NetworkInfo n = cm == null ? null : cm.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }

    boolean hasMic() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    void askMic() {
        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != REQ_MIC) return;
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (pendingWebPerm != null) {
            if (ok) pendingWebPerm.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pendingWebPerm.deny();
            pendingWebPerm = null;
        }
        if (pendingListenLang != null) {
            String l = pendingListenLang; pendingListenLang = null;
            if (ok) startListen(l, pendingListenMax); else sendSR(err("not-allowed"));
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == REQ_FILE && fileCb != null) {
            Uri[] r = null;
            if (result == RESULT_OK && data != null && data.getData() != null) r = new Uri[]{data.getData()};
            fileCb.onReceiveValue(r);
            fileCb = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        web.saveState(o);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        stopListen();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        hideBars();
    }

    @Override
    protected void onDestroy() {
        if (sr != null) { sr.destroy(); sr = null; }
        web.destroy();
        super.onDestroy();
    }

    /* ---------- konuşma tanıma ---------- */
    static JSONObject err(String e) {
        JSONObject o = new JSONObject();
        try { o.put("error", e); } catch (Exception ignored) { }
        return o;
    }

    void sendSR(JSONObject o) {
        final String js = "window.__roboSR&&window.__roboSR(" + o.toString() + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    void stopListen() {
        if (sr != null) { try { sr.cancel(); } catch (Exception ignored) { } }
    }

    void startListen(String lang, int max) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { sendSR(err("service-not-allowed")); return; }
        if (!hasMic()) { pendingListenLang = lang; pendingListenMax = max; askMic(); return; }
        if (sr == null) sr = SpeechRecognizer.createSpeechRecognizer(this);
        sr.setRecognitionListener(new RecognitionListener() {
            public void onReadyForSpeech(Bundle p) { }
            public void onBeginningOfSpeech() { }
            public void onRmsChanged(float v) { }
            public void onBufferReceived(byte[] b) { }
            public void onEndOfSpeech() { }
            public void onPartialResults(Bundle p) { }
            public void onEvent(int t, Bundle p) { }

            public void onError(int e) {
                String m = e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "no-speech"
                        : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                        : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "network"
                        : "aborted";
                sendSR(err(m));
            }

            public void onResults(Bundle r) {
                ArrayList<String> alts = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                float[] conf = r.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
                JSONObject o = new JSONObject();
                try {
                    JSONArray a = new JSONArray(), c = new JSONArray();
                    if (alts != null) for (int i = 0; i < alts.size(); i++) {
                        a.put(alts.get(i));
                        c.put(conf != null && i < conf.length && conf[i] >= 0 ? conf[i] : 0.8);
                    }
                    o.put("alts", a);
                    o.put("conf", c);
                } catch (Exception ignored) { }
                sendSR(o);
            }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, Math.max(1, Math.min(10, max)));
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        try { sr.startListening(i); } catch (Exception e) { sendSR(err("aborted")); }
    }

    /* ---------- dosya ---------- */
    boolean saveDownload(String name, String text) {
        try {
            byte[] data = text.getBytes(StandardCharsets.UTF_8);
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Robo");
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                try (OutputStream os = getContentResolver().openOutputStream(u)) { os.write(data); }
                return true;
            } else {
                File d = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                try (FileOutputStream os = new FileOutputStream(new File(d, name))) { os.write(data); }
                return true;
            }
        } catch (Exception e) { return false; }
    }

    void shareFile(String name, String text) {
        try {
            File dir = new File(getCacheDir(), "share");
            dir.mkdirs();
            File f = new File(dir, name);
            try (FileOutputStream os = new FileOutputStream(f)) { os.write(text.getBytes(StandardCharsets.UTF_8)); }
            Uri u = FileProvider.getUriForFile(this, "com.mtnakcaa.robo.files", f);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/json");
            i.putExtra(Intent.EXTRA_STREAM, u);
            i.putExtra(Intent.EXTRA_SUBJECT, "Robo yedeği");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "Yedeği kaydet"));
        } catch (Exception e) {
            Toast.makeText(this, "Paylaşılamadı", Toast.LENGTH_SHORT).show();
        }
    }

    class Bridge {
        @JavascriptInterface public boolean srAvailable() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }
        @JavascriptInterface public void listen(String lang, int max) { runOnUiThread(() -> startListen(lang, max)); }
        @JavascriptInterface public void stopListen() { runOnUiThread(MainActivity.this::stopListen); }
        @JavascriptInterface public boolean saveFile(String name, String text) { return saveDownload(name, text); }
        @JavascriptInterface public void shareFile(String name, String text) { runOnUiThread(() -> MainActivity.this.shareFile(name, text)); }
        @JavascriptInterface public String version() { return "1"; }
    }
}
