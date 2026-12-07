package com.example.ui.components

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.example.ui.theme.CyanAccent
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.SuccessGreen

enum class PermissionActionScope {
    ALL,
    SEND,
    RECEIVE,
    SCAN_QR,
    ALL_FILES
}

data class PermissionCategory(
    val id: String,
    val title: String,
    val description: String,
    val rationale: String,
    val icon: ImageVector,
    val permissions: List<String>,
    val scopes: Set<PermissionActionScope>,
    val requiresAllFilesSpecialAccess: Boolean = false
)

object DynamicPermissionManager {
    fun buildCategoriesForDevice(): List<PermissionCategory> {
        val storagePerms = when {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE -> listOf(
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED
            )
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> listOf(
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO
            )
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q -> listOf(
                Manifest.permission.READ_EXTERNAL_STORAGE
            )
            else -> listOf(
                Manifest.permission.READ_EXTERNAL_STORAGE,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            )
        }

        val nearbyWifiPerms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            listOf(Manifest.permission.NEARBY_WIFI_DEVICES)
        } else emptyList()

        val bluetoothPerms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            listOf(
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_ADVERTISE
            )
        } else emptyList()

        val notificationPerms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            listOf(Manifest.permission.POST_NOTIFICATIONS)
        } else emptyList()

        return listOf(
            PermissionCategory(
                id = "wifi_nearby",
                title = "الواي فاي المباشر والأجهزة القريبة",
                description = "مطلوب للاتصال المباشر ونقل الملفات بدون إنترنت (Android 5.0 - 15)",
                rationale = "يستخدم التطبيق بروتوكول Wi-Fi Direct لإنشاء قناة نقل بسرعة عالية بين الجهازين دون استهلاك باقة الإنترنت.",
                icon = Icons.Default.Wifi,
                permissions = nearbyWifiPerms + bluetoothPerms,
                scopes = setOf(PermissionActionScope.ALL, PermissionActionScope.SEND, PermissionActionScope.RECEIVE)
            ),
            PermissionCategory(
                id = "location",
                title = "الموقع الدقيق لاكتشاف الشبكات",
                description = "مطلوب في أندرويد لاكتشاف نقاط اتصال Wi-Fi Direct القريبة",
                rationale = "يشترط نظام أندرويد إذن الموقع عند البحث عن الأجهزة القريبة عبر Wi-Fi Direct والرادار؛ ولا يتم تتبع موقعك مطلقاً.",
                icon = Icons.Default.LocationOn,
                permissions = listOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                ),
                scopes = setOf(PermissionActionScope.ALL, PermissionActionScope.SEND, PermissionActionScope.RECEIVE)
            ),
            PermissionCategory(
                id = "storage",
                title = "التخزين الشامل والوسائط",
                description = "لقراءة الصور والفيديو والمستندات وحفظ الملفات المستلمة",
                rationale = "يتيح هذا الإذن الوصول الآمن لملفاتك المختارة والتحقق من المساحة الحرة قبل نقل الملفات الكبيرة.",
                icon = Icons.Default.Folder,
                permissions = storagePerms,
                scopes = setOf(PermissionActionScope.ALL, PermissionActionScope.SEND, PermissionActionScope.RECEIVE, PermissionActionScope.ALL_FILES),
                requiresAllFilesSpecialAccess = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ),
            PermissionCategory(
                id = "camera",
                title = "الكاميرا ومسح الـ QR",
                description = "لمسح رموز الاقتران السريع وتصوير الصور المباشرة",
                rationale = "تُستخدم الكاميرا فقط لقراءة رمز QR لربط غرفة الإرسال والاستلام بضغطة واحدة.",
                icon = Icons.Default.CameraAlt,
                permissions = listOf(Manifest.permission.CAMERA),
                scopes = setOf(PermissionActionScope.ALL, PermissionActionScope.SCAN_QR)
            ),
            PermissionCategory(
                id = "notifications",
                title = "الإشعارات وشريط التقدم",
                description = "لعرض سرعة النقل واكتمال التحقق SHA-256 في الخلفية",
                rationale = "يبقيك الإشعار على اطلاع بتقدم نقل الملفات الكبيرة عند إطفاء الشاشة أو الخروج من التطبيق.",
                icon = Icons.Default.Notifications,
                permissions = notificationPerms,
                scopes = setOf(PermissionActionScope.ALL, PermissionActionScope.SEND, PermissionActionScope.RECEIVE)
            )
        )
    }

    fun isCategoryGranted(context: Context, category: PermissionCategory): Boolean {
        val runtimeGranted = category.permissions.all { perm ->
            ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
        }
        if (category.requiresAllFilesSpecialAccess && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return runtimeGranted || Environment.isExternalStorageManager()
        }
        return runtimeGranted
    }

    fun openAllFilesAccessSettings(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                    data = Uri.parse("package:${context.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            } catch (_: Exception) {
                val fallback = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(fallback)
            }
        }
    }
}

@Composable
fun PermissionManagerCard(
    actionScope: PermissionActionScope = PermissionActionScope.ALL,
    onPermissionsUpdated: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var refreshTrigger by remember { mutableStateOf(0) }
    var pendingRationaleCategory by remember { mutableStateOf<PermissionCategory?>(null) }

    val categories = remember(refreshTrigger, actionScope) {
        DynamicPermissionManager.buildCategoriesForDevice()
            .filter { actionScope == PermissionActionScope.ALL || it.scopes.contains(actionScope) }
    }

    val launcher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        refreshTrigger++
        onPermissionsUpdated()
    }

    val allGranted = categories.all { DynamicPermissionManager.isCategoryGranted(context, it) }

    // Rationale Modal Dialog before requesting OS permissions
    pendingRationaleCategory?.let { category ->
        AlertDialog(
            onDismissRequest = { pendingRationaleCategory = null },
            title = { Text(text = category.title, fontWeight = FontWeight.Bold) },
            text = { Text(text = category.rationale, fontSize = 13.sp) },
            confirmButton = {
                Button(onClick = {
                    val target = category
                    pendingRationaleCategory = null
                    if (target.permissions.isNotEmpty()) {
                        launcher.launch(target.permissions.toTypedArray())
                    } else if (target.requiresAllFilesSpecialAccess) {
                        DynamicPermissionManager.openAllFilesAccessSettings(context)
                    }
                }) {
                    Text("موافق وتفعيل الإذن")
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingRationaleCategory = null }) {
                    Text("لاحقاً")
                }
            }
        )
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .testTag("permission_manager_card"),
        colors = CardDefaults.cardColors(containerColor = DarkSurface),
        border = CardDefaults.outlinedCardBorder().copy(
            brush = androidx.compose.ui.graphics.SolidColor(Color(0xFF334155))
        )
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(
                                if (allGranted) SuccessGreen.copy(alpha = 0.2f)
                                else ElectricBlue.copy(alpha = 0.2f)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Security,
                            contentDescription = null,
                            tint = if (allGranted) SuccessGreen else ElectricBlue,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = "مدير الأذونات التلقائي",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = if (allGranted) "جميع الأذونات مفعلة (Android 5.0-15)" else "مطلوب تفعيل الأذونات للمتابعة",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (allGranted) SuccessGreen else Color(0xFF94A3B8),
                            fontSize = 11.sp
                        )
                    }
                }

                if (!allGranted) {
                    Button(
                        onClick = {
                            val missingPerms = categories
                                .filter { !DynamicPermissionManager.isCategoryGranted(context, it) }
                                .flatMap { it.permissions }
                                .distinct()
                                .toTypedArray()
                            if (missingPerms.isNotEmpty()) {
                                launcher.launch(missingPerms)
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.testTag("grant_all_permissions_btn")
                    ) {
                        Text("تفعيل الكل", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            categories.forEach { category ->
                val granted = DynamicPermissionManager.isCategoryGranted(context, category)
                PermissionRow(
                    category = category,
                    isGranted = granted,
                    onRequest = {
                        pendingRationaleCategory = category
                    }
                )
                Spacer(modifier = Modifier.height(8.dp))
            }
        }
    }
}

@Composable
fun PermissionRow(
    category: PermissionCategory,
    isGranted: Boolean,
    onRequest: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFF0F172A))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.weight(1f)
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(
                        if (isGranted) SuccessGreen.copy(alpha = 0.15f)
                        else Color(0xFF334155)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = category.icon,
                    contentDescription = null,
                    tint = if (isGranted) SuccessGreen else CyanAccent,
                    modifier = Modifier.size(16.dp)
                )
            }
            Spacer(modifier = Modifier.width(10.dp))
            Column {
                Text(
                    text = category.title,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                Text(
                    text = category.description,
                    fontSize = 10.sp,
                    color = Color(0xFF94A3B8),
                    maxLines = 1
                )
            }
        }

        Spacer(modifier = Modifier.width(8.dp))

        if (isGranted) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(SuccessGreen.copy(alpha = 0.2f))
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.CheckCircle,
                    contentDescription = null,
                    tint = SuccessGreen,
                    modifier = Modifier.size(12.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = "مفوض",
                    color = SuccessGreen,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        } else {
            OutlinedButton(
                onClick = onRequest,
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier
                    .height(32.dp)
                    .testTag("request_perm_${category.id}")
            ) {
                Text("سماح", fontSize = 10.sp, color = CyanAccent)
            }
        }
    }
}
