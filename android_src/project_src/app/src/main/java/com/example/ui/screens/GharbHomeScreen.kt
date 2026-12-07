package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.engine.MultiProtocolEngine
import com.example.engine.ShareProtocol
import com.example.media.InAppMediaPlayerBar
import com.example.model.ScreenType

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GharbHomeScreen(
    onNavigate: (ScreenType) -> Unit,
    onOpenAiSearch: () -> Unit = {},
    onSelectProtocol: (ShareProtocol) -> Unit = {}
) {
    var activeProtocol by remember { mutableStateOf(ShareProtocol.DIRECT) }
    val protocolState = remember { MultiProtocolEngine.instance.getState() }

    Scaffold(
        topBar = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF0F172A))
                    .padding(horizontal = 16.dp, vertical = 10.dp)
            ) {
                // Top bar row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Brush.linearGradient(listOf(Color(0xFF2563EB), Color(0xFF06B6D4)))),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(text = "GS", color = Color.White, fontWeight = FontWeight.Black, fontSize = 14.sp)
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(text = "غارب شار Super-App", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(text = "نقل ملفات فائق السرعة", color = Color(0xFF94A3B8), fontSize = 11.sp)
                        }
                    }

                    Row {
                        IconButton(onClick = onOpenAiSearch) {
                            Icon(imageVector = Icons.Default.AutoAwesome, contentDescription = "AI", tint = Color(0xFF38BDF8))
                        }
                        IconButton(onClick = { onNavigate(ScreenType.HISTORY) }) {
                            Icon(imageVector = Icons.Default.History, contentDescription = "السجل", tint = Color.White)
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Live IP / Active Status Bar
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = Color(0xFF1E293B)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(Color(0xFF10B981)))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(text = "IP: ${protocolState.localIp}:2999", color = Color(0xFFE2E8F0), fontSize = 11.sp, fontWeight = FontWeight.Medium)
                        }
                        Text(text = activeProtocol.displayNameAr, color = Color(0xFF38BDF8), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        },
        bottomBar = {
            // Floating Mini Audio Bar
            Column {
                InAppMediaPlayerBar()
            }
        },
        containerColor = Color(0xFF020617)
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // 1. Two Giant Main Action Cards: Send & Receive
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Send Card
                    Card(
                        modifier = Modifier
                            .weight(1f)
                            .height(140.dp)
                            .clickable { onNavigate(ScreenType.SEND_RADAR) },
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF2563EB))
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(16.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(imageVector = Icons.Default.ArrowUpward, contentDescription = null, tint = Color.White, modifier = Modifier.size(36.dp))
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(text = "إرسال (Send)", color = Color.White, fontWeight = FontWeight.Black, fontSize = 16.sp)
                            Text(text = "بحث فوري ورادار حي", color = Color(0xFFBFDBFE), fontSize = 11.sp)
                        }
                    }

                    // Receive Card
                    Card(
                        modifier = Modifier
                            .weight(1f)
                            .height(140.dp)
                            .clickable { onNavigate(ScreenType.RECEIVE_RADAR) },
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF0D9488))
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(16.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(imageVector = Icons.Default.ArrowDownward, contentDescription = null, tint = Color.White, modifier = Modifier.size(36.dp))
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(text = "استلام (Receive)", color = Color.White, fontWeight = FontWeight.Black, fontSize = 16.sp)
                            Text(text = "بث نقطة اتصال و QR", color = Color(0xFF99F6E4), fontSize = 11.sp)
                        }
                    }
                }
            }

            // 2. 4 Quick Action Square Buttons (Camera, QR Scanner, Group, Plus)
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    QuickActionItem(icon = Icons.Default.CameraAlt, label = "تصوير وإرسال", color = Color(0xFFF43F5E)) {
                        onNavigate(ScreenType.QR_SCANNER)
                    }
                    QuickActionItem(icon = Icons.Default.QrCodeScanner, label = "مسح باركود", color = Color(0xFF06B6D4)) {
                        onNavigate(ScreenType.QR_SCANNER)
                    }
                    QuickActionItem(icon = Icons.Default.Group, label = "مجموعة P2P", color = Color(0xFFA855F7)) {
                        onNavigate(ScreenType.SEND_RADAR)
                    }
                    QuickActionItem(icon = Icons.Default.Add, label = "إضافة ملفات", color = Color(0xFF10B981)) {
                        onNavigate(ScreenType.FILE_SELECTOR)
                    }
                }
            }

            // 3. Multi-Protocol Switcher Grid (SHAREit, Zapya, ShareMe, EasyShare, iPhone, PC)
            item {
                Text(
                    text = "التوافق والاتصال مع مختلف الأنظمة والتطبيقات",
                    color = Color(0xFF94A3B8),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    ShareProtocol.values().forEach { proto ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    activeProtocol = proto
                                    MultiProtocolEngine.instance.setProtocol(proto)
                                    onSelectProtocol(proto)
                                },
                            shape = RoundedCornerShape(14.dp),
                            color = if (activeProtocol == proto) Color(0xFF1E3A8A) else Color(0xFF0F172A),
                            border = if (activeProtocol == proto) androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF38BDF8)) else null
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(text = proto.displayNameAr, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                                if (activeProtocol == proto) {
                                    Icon(imageVector = Icons.Default.Check, contentDescription = null, tint = Color(0xFF38BDF8), modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun QuickActionItem(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    color: Color,
    onClick: () -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.clickable { onClick() }
    ) {
        Box(
            modifier = Modifier
                .size(54.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(color.copy(alpha = 0.15f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(imageVector = icon, contentDescription = label, tint = color, modifier = Modifier.size(24.dp))
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(text = label, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Medium)
    }
}
