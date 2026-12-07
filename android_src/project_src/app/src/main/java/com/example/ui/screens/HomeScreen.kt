package com.example.ui.screens

import android.content.Intent
import android.os.Environment
import android.os.StatFs
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CleaningServices
import androidx.compose.material.icons.filled.Computer
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.InsertDriveFile
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.PhoneIphone
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.model.FileCategory
import com.example.model.ScreenType
import com.example.model.TransferRecord
import com.example.ui.components.CompatibilityBanner
import com.example.ui.components.DynamicPermissionManager
import com.example.ui.components.PermissionActionScope
import com.example.ui.components.PermissionManagerCard
import com.example.ui.theme.CyanAccent
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.VioletAccent
import com.example.viewmodel.ShareViewModel
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    viewModel: ShareViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)

    var showMenu by remember { mutableStateOf(false) }
    var aiQuery by remember { mutableStateOf("") }
    var showPermissionsSection by remember { mutableStateOf(false) }
    var selectedBottomTab by remember { mutableIntStateOf(0) } // 0: Home, 1: Files, 2: Images, 3: Music, 4: Apps
    var pendingScopedAction by remember { mutableStateOf<Pair<PermissionActionScope, () -> Unit>?>(null) }

    val storageStats = remember {
        try {
            val stat = StatFs(Environment.getDataDirectory().path)
            val totalBytes = stat.totalBytes.coerceAtLeast(1L)
            val availBytes = stat.availableBytes.coerceAtLeast(0L)
            val availGb = availBytes.toDouble() / (1024.0 * 1024.0 * 1024.0)
            val usedRatio = ((totalBytes - availBytes).toFloat() / totalBytes.toFloat()).coerceIn(0.04f, 0.98f)
            String.format(java.util.Locale.US, "%.1f GB متاح", availGb) to usedRatio
        } catch (_: Exception) {
            "— متاح" to 0.35f
        }
    }

    fun runWithPermissionScope(actionScope: PermissionActionScope, action: () -> Unit) {
        val scopedCategories = DynamicPermissionManager.buildCategoriesForDevice()
            .filter { it.scopes.contains(actionScope) }
        val allGranted = scopedCategories.all { DynamicPermissionManager.isCategoryGranted(context, it) }
        if (allGranted) {
            action()
        } else {
            pendingScopedAction = actionScope to action
        }
    }

    // Direct Camera Capture Launcher
    val cameraLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.TakePicturePreview()
    ) { bitmap ->
        if (bitmap != null) {
            val file = java.io.File(context.cacheDir, "snap_${System.currentTimeMillis()}.jpg")
            java.io.FileOutputStream(file).use { fos ->
                bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 90, fos)
            }
            viewModel.handleIncomingIntentUris(listOf(android.net.Uri.fromFile(file)))
        }
    }

    pendingScopedAction?.let { (requiredScope, onProceed) ->
        AlertDialog(
            onDismissRequest = { pendingScopedAction = null },
            containerColor = DarkSurface,
            title = {
                Text(
                    text = "تفعيل الأذونات المطلوبة",
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            },
            text = {
                PermissionManagerCard(
                    actionScope = requiredScope,
                    onPermissionsUpdated = {
                        viewModel.refreshMedia()
                        val grantedNow = DynamicPermissionManager.buildCategoriesForDevice()
                            .filter { it.scopes.contains(requiredScope) }
                            .all { DynamicPermissionManager.isCategoryGranted(context, it) }
                        if (grantedNow) {
                            pendingScopedAction = null
                            onProceed()
                        }
                    }
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        pendingScopedAction = null
                        onProceed()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue)
                ) {
                    Text("متابعة", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingScopedAction = null }) {
                    Text("إلغاء", color = Color(0xFF94A3B8))
                }
            }
        )
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = DarkSurface,
                modifier = Modifier.width(300.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(16.dp)
                ) {
                    // Drawer Header: User Profile
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(50.dp)
                                .clip(CircleShape)
                                .background(Brush.linearGradient(listOf(ElectricBlue, CyanAccent))),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.AccountCircle,
                                contentDescription = "Profile Avatar",
                                tint = Color.White,
                                modifier = Modifier.size(32.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                text = "مستخدم غارب شار (Gharb Share)",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                            Text(
                                text = uiState.deviceName,
                                style = MaterialTheme.typography.labelSmall,
                                color = CyanAccent,
                                fontSize = 11.sp
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    // Storage Capacity Card
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A)),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Default.Storage,
                                        contentDescription = null,
                                        tint = CyanAccent,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "تخزين الجهاز",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                }
                                Text(
                                    text = storageStats.first,
                                    fontSize = 11.sp,
                                    color = SuccessGreen
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            LinearProgressIndicator(
                                progress = { storageStats.second },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(CircleShape),
                                color = ElectricBlue,
                                trackColor = Color(0xFF334155)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))
                    HorizontalDivider(color = Color(0xFF334155))
                    Spacer(modifier = Modifier.height(12.dp))

                    // Navigation Drawer Menu Items
                    NavigationDrawerItem(
                        label = { Text("الرئيسية", color = Color.White) },
                        icon = { Icon(Icons.Default.Home, null, tint = CyanAccent) },
                        selected = true,
                        onClick = { scope.launch { drawerState.close() } },
                        colors = NavigationDrawerItemDefaults.colors(selectedContainerColor = ElectricBlue.copy(alpha = 0.2f))
                    )

                    NavigationDrawerItem(
                        label = { Text("إدارة الأذونات والخصائص", color = Color.White) },
                        icon = { Icon(Icons.Default.Security, null, tint = SuccessGreen) },
                        selected = false,
                        onClick = {
                            showPermissionsSection = true
                            scope.launch { drawerState.close() }
                        }
                    )

                    NavigationDrawerItem(
                        label = { Text("محسن التخزين (Optimizer)", color = Color.White) },
                        icon = { Icon(Icons.Default.CleaningServices, null, tint = VioletAccent) },
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            viewModel.navigateTo(ScreenType.HISTORY)
                        }
                    )

                    NavigationDrawerItem(
                        label = { Text("مشاركة ويب / آيفون (iOS)", color = Color.White) },
                        icon = { Icon(Icons.Default.PhoneIphone, null, tint = ElectricBlue) },
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            viewModel.navigateTo(ScreenType.WEB_SHARE_IOS)
                        }
                    )

                    NavigationDrawerItem(
                        label = { Text("دعوة الأصدقاء ومشاركة التطبيق", color = Color.White) },
                        icon = { Icon(Icons.Default.Share, null, tint = CyanAccent) },
                        selected = false,
                        onClick = {
                            scope.launch { drawerState.close() }
                            val intent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_TEXT, "حمل تطبيق غارب شار (Gharb Share) لمشاركة الملفات بسرعة فائقة وبدون نت")
                            }
                            context.startActivity(Intent.createChooser(intent, "دعوة أصدقاء"))
                        }
                    )

                    NavigationDrawerItem(
                        label = { Text("إعدادات التطبيق والأذونات", color = Color.White) },
                        icon = { Icon(Icons.Default.Settings, null, tint = Color(0xFF94A3B8)) },
                        selected = false,
                        onClick = {
                            showPermissionsSection = true
                            scope.launch { drawerState.close() }
                        }
                    )
                }
            }
        }
    ) {
        Scaffold(
            modifier = modifier.fillMaxSize(),
            containerColor = DarkBackground,
            topBar = {
                TopAppBar(
                    navigationIcon = {
                        IconButton(
                            onClick = { scope.launch { drawerState.open() } },
                            modifier = Modifier.testTag("nav_drawer_toggle")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Menu,
                                contentDescription = "Open Navigation Drawer",
                                tint = Color.White
                            )
                        }
                    },
                    title = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(Brush.linearGradient(listOf(ElectricBlue, CyanAccent))),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Send,
                                    contentDescription = null,
                                    tint = Color.White,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(10.dp))
                            Column {
                                Text(
                                    text = stringResource(R.string.app_name),
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color.White
                                )
                                Text(
                                    text = uiState.deviceName,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = CyanAccent,
                                    fontSize = 10.sp
                                )
                            }
                        }
                    },
                    actions = {
                        IconButton(
                            onClick = { showPermissionsSection = !showPermissionsSection },
                            modifier = Modifier.testTag("top_permissions_btn")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Security,
                                contentDescription = "Permissions",
                                tint = SuccessGreen
                            )
                        }
                        IconButton(
                            onClick = { viewModel.navigateTo(ScreenType.HISTORY) },
                            modifier = Modifier.testTag("history_top_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.History,
                                contentDescription = "Transfer History",
                                tint = Color.White
                            )
                        }
                        IconButton(
                            onClick = { showMenu = !showMenu },
                            modifier = Modifier.testTag("overflow_menu_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.MoreVert,
                                contentDescription = "More Options",
                                tint = Color.White
                            )
                        }

                        DropdownMenu(
                            expanded = showMenu,
                            onDismissRequest = { showMenu = false },
                            modifier = Modifier.background(DarkSurface)
                        ) {
                            DropdownMenuItem(
                                text = { Text("دعوة ومشاركة التطبيق", color = Color.White) },
                                leadingIcon = { Icon(Icons.Default.Share, null, tint = CyanAccent) },
                                onClick = {
                                    showMenu = false
                                    val intent = Intent(Intent.ACTION_SEND).apply {
                                        type = "text/plain"
                                        putExtra(Intent.EXTRA_TEXT, "حمل تطبيق غارب شار (Gharb Share) لمشاركة الملفات بسرعة فائقة وبدون نت")
                                    }
                                    context.startActivity(Intent.createChooser(intent, "دعوة أصدقاء"))
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("أذونات النظام", color = Color.White) },
                                leadingIcon = { Icon(Icons.Default.Security, null, tint = SuccessGreen) },
                                onClick = {
                                    showMenu = false
                                    showPermissionsSection = true
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("مشاركة ويب / آيفون", color = Color.White) },
                                leadingIcon = { Icon(Icons.Default.Settings, null, tint = ElectricBlue) },
                                onClick = {
                                    showMenu = false
                                    viewModel.navigateTo(ScreenType.WEB_SHARE_IOS)
                                }
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = DarkSurface)
                )
            },
            bottomBar = {
                // Bottom Navigation Structure for Files, Images, Music, Apps, and History
                NavigationBar(
                    containerColor = DarkSurface,
                    modifier = Modifier.navigationBarsPadding()
                ) {
                    NavigationBarItem(
                        selected = selectedBottomTab == 0,
                        onClick = {
                            selectedBottomTab = 0
                        },
                        icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                        label = { Text("الرئيسية", fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color.White,
                            selectedTextColor = CyanAccent,
                            indicatorColor = ElectricBlue,
                            unselectedIconColor = Color(0xFF94A3B8),
                            unselectedTextColor = Color(0xFF94A3B8)
                        )
                    )

                    NavigationBarItem(
                        selected = selectedBottomTab == 1,
                        onClick = {
                            selectedBottomTab = 1
                            runWithPermissionScope(PermissionActionScope.ALL_FILES) {
                                viewModel.selectCategory(FileCategory.DOCUMENT)
                                viewModel.navigateTo(ScreenType.FILE_SELECTOR)
                            }
                        },
                        icon = { Icon(Icons.Default.Folder, contentDescription = "Files") },
                        label = { Text("الملفات", fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color.White,
                            selectedTextColor = CyanAccent,
                            indicatorColor = ElectricBlue,
                            unselectedIconColor = Color(0xFF94A3B8),
                            unselectedTextColor = Color(0xFF94A3B8)
                        )
                    )

                    NavigationBarItem(
                        selected = selectedBottomTab == 2,
                        onClick = {
                            selectedBottomTab = 2
                            runWithPermissionScope(PermissionActionScope.ALL_FILES) {
                                viewModel.selectCategory(FileCategory.PHOTO)
                                viewModel.navigateTo(ScreenType.FILE_SELECTOR)
                            }
                        },
                        icon = { Icon(Icons.Default.Image, contentDescription = "Images") },
                        label = { Text("الصور", fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color.White,
                            selectedTextColor = CyanAccent,
                            indicatorColor = ElectricBlue,
                            unselectedIconColor = Color(0xFF94A3B8),
                            unselectedTextColor = Color(0xFF94A3B8)
                        )
                    )

                    NavigationBarItem(
                        selected = selectedBottomTab == 3,
                        onClick = {
                            selectedBottomTab = 3
                            runWithPermissionScope(PermissionActionScope.ALL_FILES) {
                                viewModel.selectCategory(FileCategory.AUDIO)
                                viewModel.navigateTo(ScreenType.FILE_SELECTOR)
                            }
                        },
                        icon = { Icon(Icons.Default.MusicNote, contentDescription = "Music") },
                        label = { Text("الموسيقى", fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color.White,
                            selectedTextColor = CyanAccent,
                            indicatorColor = ElectricBlue,
                            unselectedIconColor = Color(0xFF94A3B8),
                            unselectedTextColor = Color(0xFF94A3B8)
                        )
                    )

                    NavigationBarItem(
                        selected = selectedBottomTab == 4,
                        onClick = {
                            selectedBottomTab = 4
                            runWithPermissionScope(PermissionActionScope.ALL_FILES) {
                                viewModel.selectCategory(FileCategory.APP)
                                viewModel.navigateTo(ScreenType.FILE_SELECTOR)
                            }
                        },
                        icon = { Icon(Icons.Default.Apps, contentDescription = "Apps") },
                        label = { Text("التطبيقات", fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color.White,
                            selectedTextColor = CyanAccent,
                            indicatorColor = ElectricBlue,
                            unselectedIconColor = Color(0xFF94A3B8),
                            unselectedTextColor = Color(0xFF94A3B8)
                        )
                    )
                }
            }
        ) { innerPadding ->
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                item { Spacer(modifier = Modifier.height(4.dp)) }

                // Permission Management Module Banner (if toggled or missing)
                if (showPermissionsSection) {
                    item {
                        PermissionManagerCard(
                            onPermissionsUpdated = {
                                viewModel.refreshMedia()
                            }
                        )
                    }
                }

                // AI Smart Search Bar
                item {
                    OutlinedTextField(
                        value = aiQuery,
                        onValueChange = {
                            aiQuery = it
                            viewModel.setSearchQuery(it)
                        },
                        placeholder = { Text("بحث ذكي عبر الذكاء الاصطناعي... / AI Search", color = Color(0xFF94A3B8), fontSize = 13.sp) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Default.AutoAwesome,
                                contentDescription = "AI Search",
                                tint = CyanAccent,
                                modifier = Modifier.size(20.dp)
                            )
                        },
                        trailingIcon = {
                            if (aiQuery.isNotEmpty()) {
                                IconButton(onClick = {
                                    aiQuery = ""
                                    viewModel.setSearchQuery("")
                                }) {
                                    Icon(Icons.Default.Search, null, tint = Color.White)
                                }
                            }
                        },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("ai_search_bar"),
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = DarkSurface,
                            unfocusedContainerColor = DarkSurface,
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedBorderColor = CyanAccent,
                            unfocusedBorderColor = Color(0xFF334155)
                        )
                    )
                }

                // Network Info Pill
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(DarkSurface)
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(SuccessGreen)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "IP: ${uiState.localIp}",
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFFE2E8F0)
                            )
                        }
                        Text(
                            text = "سرعة Wi-Fi كاملة (بدون نت)",
                            style = MaterialTheme.typography.labelSmall,
                            color = CyanAccent,
                            fontSize = 11.sp
                        )
                    }
                }

                // Main Action Cards: Send & Receive
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // Send Button
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .height(130.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .clickable {
                                    runWithPermissionScope(PermissionActionScope.SEND) {
                                        viewModel.navigateTo(ScreenType.FILE_SELECTOR)
                                    }
                                }
                                .testTag("main_send_button"),
                            colors = CardDefaults.cardColors(containerColor = Color.Transparent)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(ElectricBlue, Color(0xFF1D4ED8))
                                        )
                                    )
                                    .padding(16.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Box(
                                        modifier = Modifier
                                            .size(48.dp)
                                            .clip(CircleShape)
                                            .background(Color.White.copy(alpha = 0.2f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.ArrowUpward,
                                            contentDescription = "Send",
                                            tint = Color.White,
                                            modifier = Modifier.size(28.dp)
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(10.dp))
                                    Text(
                                        text = "إرسال (Send)",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "تطبيقات، صور، فيديو",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White.copy(alpha = 0.8f),
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }

                        // Receive Button
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .height(130.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .clickable {
                                    runWithPermissionScope(PermissionActionScope.RECEIVE) {
                                        viewModel.navigateTo(ScreenType.RECEIVE_RADAR)
                                    }
                                }
                                .testTag("main_receive_button"),
                            colors = CardDefaults.cardColors(containerColor = Color.Transparent)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(Color(0xFF0284C7), Color(0xFF0F766E))
                                        )
                                    )
                                    .padding(16.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Box(
                                        modifier = Modifier
                                            .size(48.dp)
                                            .clip(CircleShape)
                                            .background(Color.White.copy(alpha = 0.2f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.ArrowDownward,
                                            contentDescription = "Receive",
                                            tint = Color.White,
                                            modifier = Modifier.size(28.dp)
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(10.dp))
                                    Text(
                                        text = "استلام (Receive)",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "من أي جهاز أو تطبيق",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White.copy(alpha = 0.8f),
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }
                    }
                }

                // Quick Tools Bar: Direct Camera Snap, Direct QR Receive, Group Join & Group Create
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        // Direct Snap & Send
                        QuickToolItem(
                            icon = Icons.Default.CameraAlt,
                            title = "تصوير وإرسال",
                            color = Color(0xFFEC4899),
                            modifier = Modifier.weight(1f),
                            onClick = {
                                runWithPermissionScope(PermissionActionScope.SCAN_QR) {
                                    cameraLauncher.launch(null)
                                }
                            }
                        )

                        // Direct QR Receive
                        QuickToolItem(
                            icon = Icons.Default.QrCodeScanner,
                            title = "مسح باركود",
                            color = CyanAccent,
                            modifier = Modifier.weight(1f),
                            onClick = {
                                runWithPermissionScope(PermissionActionScope.SCAN_QR) {
                                    viewModel.navigateTo(ScreenType.QR_SCANNER)
                                }
                            }
                        )

                        // Group Join
                        QuickToolItem(
                            icon = Icons.Default.Group,
                            title = "انضمام لمجموعة",
                            color = VioletAccent,
                            modifier = Modifier.weight(1f),
                            onClick = {
                                runWithPermissionScope(PermissionActionScope.RECEIVE) {
                                    viewModel.navigateTo(ScreenType.RECEIVE_RADAR)
                                }
                            }
                        )

                        // Group Create
                        QuickToolItem(
                            icon = Icons.Default.Add,
                            title = "إنشاء مجموعة",
                            color = SuccessGreen,
                            modifier = Modifier.weight(1f),
                            onClick = {
                                runWithPermissionScope(PermissionActionScope.SEND) {
                                    viewModel.navigateTo(ScreenType.FILE_SELECTOR)
                                }
                            }
                        )
                    }
                }

                // Cross-Platform Bridges (iPhone / iOS WebShare & PC)
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // iOS iPhone WebShare Card
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .clickable { viewModel.navigateTo(ScreenType.WEB_SHARE_IOS) }
                                .testTag("ios_share_button"),
                            colors = CardDefaults.cardColors(containerColor = DarkSurface),
                            border = CardDefaults.outlinedCardBorder().copy(
                                brush = androidx.compose.ui.graphics.SolidColor(Color(0xFF334155))
                            )
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(VioletAccent.copy(alpha = 0.2f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.PhoneIphone,
                                        contentDescription = "iPhone",
                                        tint = VioletAccent,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = "مشاركة مع آيفون",
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "عبر المتصفح و QR",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color(0xFF94A3B8),
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }

                        // PC / Computer Share Card
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .clickable { viewModel.navigateTo(ScreenType.WEB_SHARE_IOS) }
                                .testTag("pc_share_button"),
                            colors = CardDefaults.cardColors(containerColor = DarkSurface),
                            border = CardDefaults.outlinedCardBorder().copy(
                                brush = androidx.compose.ui.graphics.SolidColor(Color(0xFF334155))
                            )
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(CyanAccent.copy(alpha = 0.2f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Computer,
                                        contentDescription = "PC Transfer",
                                        tint = CyanAccent,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = "نقل للكمبيوتر",
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "رابط شبكة مباشر",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color(0xFF94A3B8),
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }
                    }
                }

                // Compatibility Banner (Zapya, SHAREit, ShareMe, EasyShare)
                item {
                    CompatibilityBanner()
                }

                // Recent Transferred Files Section
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "الملفات المستلمة مؤخراً",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = "${uiState.transferHistory.size} ملف",
                            style = MaterialTheme.typography.labelSmall,
                            color = CyanAccent
                        )
                    }
                }

                if (uiState.transferHistory.isEmpty()) {
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = DarkSurface),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = Icons.Default.FolderOpen,
                                    contentDescription = null,
                                    tint = Color(0xFF64748B),
                                    modifier = Modifier.size(40.dp)
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = "لا توجد ملفات مستلمة بعد",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color(0xFF94A3B8)
                                )
                                Text(
                                    text = "اضغط على استلام لبدء استقبال الملفات من أي هاتف",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color(0xFF64748B),
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                } else {
                    items(uiState.transferHistory.take(5)) { record ->
                        RecentFileRow(
                            record = record,
                            onOpen = { viewModel.openReceivedFile(record) },
                            onShare = { viewModel.shareReceivedFile(record) }
                        )
                    }
                }

                item { Spacer(modifier = Modifier.height(24.dp)) }
            }
        }
    }
}

@Composable
fun QuickToolItem(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    color: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .clickable { onClick() },
        colors = CardDefaults.cardColors(containerColor = DarkSurface),
        border = CardDefaults.outlinedCardBorder().copy(
            brush = androidx.compose.ui.graphics.SolidColor(Color(0xFF334155))
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 10.dp, horizontal = 4.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(color.copy(alpha = 0.2f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = title,
                    tint = color,
                    modifier = Modifier.size(18.dp)
                )
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = title,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                maxLines = 1
            )
        }
    }
}

@Composable
fun RecentFileRow(
    record: TransferRecord,
    onOpen: () -> Unit,
    onShare: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable { onOpen() }
            .testTag("recent_file_${record.id}"),
        colors = CardDefaults.cardColors(containerColor = DarkSurface)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFF1E293B)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.InsertDriveFile,
                        contentDescription = null,
                        tint = CyanAccent,
                        modifier = Modifier.size(22.dp)
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = record.fileName,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White,
                        maxLines = 1
                    )
                    Text(
                        text = record.formattedSize,
                        style = MaterialTheme.typography.labelSmall,
                        color = Color(0xFF94A3B8),
                        fontSize = 11.sp
                    )
                }
            }

            Row {
                IconButton(onClick = onShare, modifier = Modifier.size(36.dp)) {
                    Icon(
                        imageVector = Icons.Default.Share,
                        contentDescription = "Share",
                        tint = Color(0xFF94A3B8),
                        modifier = Modifier.size(18.dp)
                    )
                }
                IconButton(onClick = onOpen, modifier = Modifier.size(36.dp)) {
                    Icon(
                        imageVector = Icons.Default.FolderOpen,
                        contentDescription = "Open",
                        tint = ElectricBlue,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
    }
}
