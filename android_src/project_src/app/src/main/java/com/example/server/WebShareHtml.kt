package com.example.server

import com.example.model.ShareFileItem

object WebShareHtml {

    fun generateHtml(
        serverDeviceName: String,
        sharedFiles: List<ShareFileItem>
    ): String {
        val filesRows = if (sharedFiles.isEmpty()) {
            """<div class="empty-state">لا توجد ملفات جاهزة للتحميل حالياً. يمكنك رفع ملفات من جهازك أدناه.<br><span style="color:#94a3b8; font-size:13px;">No files offered for download yet. You can upload files below.</span></div>"""
        } else {
            sharedFiles.joinToString("") { file ->
                val badge = when (file.category.name) {
                    "APP" -> "APK"
                    "PHOTO" -> "IMG"
                    "VIDEO" -> "VID"
                    "AUDIO" -> "AUD"
                    else -> "FILE"
                }
                """
                <div class="file-card">
                    <div class="file-badge">$badge</div>
                    <div class="file-info">
                        <div class="file-name">${escapeHtml(file.name)}</div>
                        <div class="file-size">${file.formattedSize}</div>
                    </div>
                    <a href="/download?id=${file.id}" class="btn-download" download="${escapeHtml(file.name)}">
                        تحميل / Download
                    </a>
                </div>
                """.trimIndent()
            }
        }

        return """
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SuperShare - مشاركة فائقة السرعة</title>
    <style>
        :root {
            --primary: #2563eb;
            --primary-hover: #1d4ed8;
            --accent: #06b6d4;
            --bg: #0f172a;
            --card-bg: #1e293b;
            --text: #f8fafc;
            --text-secondary: #94a3b8;
            --border: #334155;
            --success: #10b981;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
        body { background: var(--bg); color: var(--text); padding: 20px; min-height: 100vh; }
        .container { max-width: 640px; margin: 0 auto; }
        header { text-align: center; margin-bottom: 24px; padding: 16px; background: var(--card-bg); border-radius: 16px; border: 1px solid var(--border); }
        .logo { font-size: 26px; font-weight: 800; background: linear-gradient(135deg, #60a5fa, #06b6d4); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .subtitle { font-size: 13px; color: var(--text-secondary); margin-top: 4px; }
        .device-badge { display: inline-block; background: rgba(37,99,235,0.2); color: #60a5fa; padding: 4px 12px; border-radius: 20px; font-size: 12px; margin-top: 8px; font-weight: 600; }
        .section-title { font-size: 18px; font-weight: 700; margin: 20px 0 12px; display: flex; align-items: center; gap: 8px; }
        .card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 16px; padding: 20px; margin-bottom: 20px; }
        .dropzone { border: 2px dashed var(--primary); border-radius: 12px; padding: 24px; text-align: center; cursor: pointer; transition: 0.2s; background: rgba(37,99,235,0.05); }
        .dropzone:hover { background: rgba(37,99,235,0.15); border-color: var(--accent); }
        .dropzone-icon { font-size: 40px; margin-bottom: 8px; }
        .dropzone-title { font-size: 16px; font-weight: 700; margin-bottom: 4px; }
        .dropzone-desc { font-size: 12px; color: var(--text-secondary); }
        #fileInput { display: none; }
        .progress-bar-container { height: 8px; background: var(--border); border-radius: 4px; margin-top: 14px; overflow: hidden; display: none; }
        .progress-bar { height: 100%; width: 0%; background: linear-gradient(90deg, var(--primary), var(--accent)); transition: width 0.1s; }
        .status-text { font-size: 13px; text-align: center; margin-top: 8px; color: var(--text-secondary); }
        .file-card { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; background: rgba(15,23,42,0.6); border: 1px solid var(--border); border-radius: 12px; margin-bottom: 10px; gap: 12px; }
        .file-badge { background: var(--primary); color: white; padding: 6px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
        .file-info { flex: 1; min-width: 0; }
        .file-name { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; direction: ltr; text-align: right; }
        .file-size { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
        .btn-download { background: var(--primary); color: white; text-decoration: none; padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; white-space: nowrap; transition: 0.2s; }
        .btn-download:hover { background: var(--primary-hover); }
        .empty-state { text-align: center; padding: 24px; color: var(--text-secondary); font-size: 14px; line-height: 1.6; }
        .badge-bar { display: flex; justify-content: center; gap: 8px; margin-top: 14px; font-size: 11px; color: var(--text-secondary); flex-wrap: wrap; }
        .pill { background: rgba(255,255,255,0.05); padding: 4px 8px; border-radius: 6px; border: 1px solid var(--border); }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <div class="logo">⚡ SuperShare Web Portal</div>
            <div class="subtitle">مشاركة سريعة ومباشرة متوافقة مع آيفون وجميع الأجهزة</div>
            <div class="device-badge">متصل بجهاز: ${escapeHtml(serverDeviceName)}</div>
        </header>

        <div class="section-title">📤 إرسال ملفات إلى هاتف أندرويد (Send to Phone)</div>
        <div class="card">
            <div class="dropzone" id="dropzone" onclick="document.getElementById('fileInput').click()">
                <div class="dropzone-icon">📁</div>
                <div class="dropzone-title">اضغط هنا لاختيار صور أو فيديوهات أو ملفات</div>
                <div class="dropzone-desc">Tap to select photos, videos or files from iPhone / PC</div>
                <input type="file" id="fileInput" multiple onchange="handleFileSelect(this.files)">
            </div>
            <div class="progress-bar-container" id="progressContainer">
                <div class="progress-bar" id="progressBar"></div>
            </div>
            <div class="status-text" id="statusText"></div>
        </div>

        <div class="section-title">📥 تحميل الملفات من أندرويد (Download Shared Files)</div>
        <div class="card">
            $filesRows
        </div>

        <div class="badge-bar">
            <span class="pill">✓ متوافق مع Safari على iPhone</span>
            <span class="pill">✓ لا يتطلب إنترنت</span>
            <span class="pill">✓ سرعة Wi-Fi كاملة</span>
            <span class="pill">✓ زابيا • شيرت • شرمي</span>
        </div>
    </div>

    <script>
        function handleFileSelect(files) {
            if (!files || files.length === 0) return;
            const progressContainer = document.getElementById('progressContainer');
            const progressBar = document.getElementById('progressBar');
            const statusText = document.getElementById('statusText');

            progressContainer.style.display = 'block';
            statusText.innerText = 'جاري الإرسال... (0/' + files.length + ')';
            
            uploadQueue(Array.from(files), 0);
        }

        function uploadQueue(files, index) {
            if (index >= files.length) {
                document.getElementById('statusText').innerText = '✅ تم إرسال جميع الملفات بنجاح! / All files sent!';
                document.getElementById('progressBar').style.width = '100%';
                setTimeout(() => { location.reload(); }, 2000);
                return;
            }

            const file = files[index];
            const xhr = new XMLHttpRequest();
            const formData = new FormData();
            formData.append('file', file, file.name);

            xhr.upload.onprogress = function(e) {
                if (e.lengthComputable) {
                    const pct = Math.round((e.loaded / e.total) * 100);
                    document.getElementById('progressBar').style.width = pct + '%';
                    document.getElementById('statusText').innerText = 
                        'جاري إرسال: ' + file.name + ' (' + pct + '%) [' + (index + 1) + '/' + files.length + ']';
                }
            };

            xhr.onload = function() {
                if (xhr.status === 200) {
                    uploadQueue(files, index + 1);
                } else {
                    document.getElementById('statusText').innerText = '❌ خطأ أثناء رفع: ' + file.name;
                }
            };

            xhr.onerror = function() {
                document.getElementById('statusText').innerText = '❌ فشل الاتصال بالهاتف.';
            };

            xhr.open('POST', '/upload', true);
            xhr.send(formData);
        }
    </script>
</body>
</html>
        """.trimIndent()
    }

    private fun escapeHtml(text: String): String {
        return text.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;")
    }
}
