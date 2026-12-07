package com.example.ui.screens

import androidx.activity.compose.BackHandler
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import java.io.File
import androidx.core.content.FileProvider
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Contacts
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.FolderZip
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.model.FileCategory
import com.example.model.ScreenType
import com.example.model.ShareFileItem
import com.example.ui.theme.CyanAccent
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.DarkSurfaceVariant
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.SuccessGreen
import com.example.viewmodel.ShareViewModel
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun FileSelectorScreen(
    viewModel: ShareViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    BackHandler {
        viewModel.navigateBack()
    }

    val categories = listOf(
        "تطبيقات (APKs)",
        "الصور (Photos)",
        "فيديو (Videos)",
        "صوتيات (Music)",
        "مستندات (Docs)",
        "جهات الاتصال (Contacts)",
        "الملفات الكبيرة (>20MB)",
        "الملفات الحديثة (Recent)"
    )

    val pagerState = rememberPagerState(pageCount = { categories.size })

    val documentPickerLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        if (uris.isNotEmpty()) {
            viewModel.addSelectedUris(uris)
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = DarkBackground,
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = "اختر الملفات للإرسال",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                },
                navigationIcon = {
                    IconButton(
                        onClick = { viewModel.navigateBack() },
                        modifier = Modifier.testTag("file_selector_back_btn")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = Color.White
                        )
                    }
                },
                actions = {
                    IconButton(
                        onClick = { documentPickerLauncher.launch(arrayOf("*/*")) },
                        modifier = Modifier.testTag("pick_documents_btn")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Description,
                            contentDescription = "Pick Files",
                            tint = CyanAccent
                        )
                    }
                    TextButton(
                        onClick = { viewModel.selectAllCurrentCategory() },
                        modifier = Modifier.testTag("select_all_btn")
                    ) {
                        Text(
                            text = "تحديد الكل",
                            color = CyanAccent,
                            fontWeight = FontWeight.Bold
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = DarkSurface)
            )
        },
        bottomBar = {
            if (uiState.selectedFiles.isNotEmpty()) {
                SurfaceBottomBar(
                    selectedCount = uiState.selectedFiles.size,
                    formattedSize = uiState.formattedSelectedSize,
                    onClear = { viewModel.clearSelection() },
                    onSend = { viewModel.navigateTo(ScreenType.SEND_RADAR) },
                    onShareExternal = {
                        val selected = uiState.selectedFiles.toList()
                        val uris = ArrayList<Uri>()
                        selected.forEach { item ->
                            val uri = item.uri ?: item.filePath?.let { path ->
                                runCatching {
                                    FileProvider.getUriForFile(
                                        context,
                                        "${context.packageName}.fileprovider",
                                        File(path)
                                    )
                                }.getOrNull()
                            }
                            if (uri != null) uris.add(uri)
                        }
                        if (uris.isNotEmpty()) {
                            val shareIntent = if (uris.size == 1) {
                                Intent(Intent.ACTION_SEND).apply {
                                    type = selected.firstOrNull()?.mimeType?.takeIf { it.isNotBlank() } ?: "*/*"
                                    putExtra(Intent.EXTRA_STREAM, uris.first())
                                }
                            } else {
                                Intent(Intent.ACTION_SEND_MULTIPLE).apply {
                                    type = "*/*"
                                    putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
                                }
                            }.apply {
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                clipData = ClipData.newUri(context.contentResolver, "ملفات للمشاركة", uris.first()).also { clip ->
                                    uris.drop(1).forEach { clip.addItem(ClipData.Item(it)) }
                                }
                            }
                            context.startActivity(Intent.createChooser(shareIntent, "إرسال إلى تطبيق آخر مثل SHAREit أو Zapya"))
                        }
                    }
                )
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            // Category Scrollable Tab Bar
            ScrollableTabRow(
                selectedTabIndex = pagerState.currentPage,
                containerColor = DarkSurface,
                contentColor = CyanAccent,
                edgePadding = 12.dp
            ) {
                categories.forEachIndexed { index, title ->
                    val isSelected = pagerState.currentPage == index
                    Tab(
                        selected = isSelected,
                        onClick = {
                            scope.launch { pagerState.animateScrollToPage(index) }
                        },
                        text = {
                            Text(
                                text = title,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                color = if (isSelected) CyanAccent else Color(0xFF94A3B8)
                            )
                        },
                        modifier = Modifier.testTag("tab_$index")
                    )
                }
            }

            // Search Bar
            OutlinedTextField(
                value = uiState.searchQuery,
                onValueChange = { viewModel.setSearchQuery(it) },
                placeholder = { Text("بحث في الملفات... / Search files", color = Color(0xFF64748B)) },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Search,
                        contentDescription = "Search",
                        tint = Color(0xFF94A3B8)
                    )
                },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
                    .testTag("search_field"),
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = DarkSurface,
                    unfocusedContainerColor = DarkSurface,
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    focusedBorderColor = CyanAccent,
                    unfocusedBorderColor = Color(0xFF334155)
                )
            )

            // Horizontal Pager for Smooth Swiping between Categories
            HorizontalPager(
                state = pagerState,
                modifier = Modifier.fillMaxSize()
            ) { page ->
                val currentList = when (page) {
                    0 -> uiState.apps
                    1 -> uiState.photos
                    2 -> uiState.videos
                    3 -> uiState.audio
                    4 -> uiState.documents
                    5 -> uiState.contacts
                    6 -> (uiState.photos + uiState.videos + uiState.documents).filter { it.size > 20 * 1024 * 1024L }
                    7 -> uiState.recentFiles
                    else -> emptyList()
                }.filter {
                    if (uiState.searchQuery.isBlank()) true
                    else it.name.contains(uiState.searchQuery, ignoreCase = true)
                }

                if (uiState.isLoadingMedia) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = CyanAccent)
                    }
                } else if (currentList.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(24.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "لا توجد ملفات في هذا القسم حالياً",
                            color = Color(0xFF94A3B8),
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(currentList, key = { it.id }) { file ->
                            val isSelected = uiState.selectedFiles.contains(file)
                            FileSelectableRow(
                                file = file,
                                isSelected = isSelected,
                                onToggle = { viewModel.toggleFileSelection(file) }
                            )
                        }
                        item { Spacer(modifier = Modifier.height(80.dp)) }
                    }
                }
            }
        }
    }
}

@Composable
fun FileSelectableRow(
    file: ShareFileItem,
    isSelected: Boolean,
    onToggle: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .clickable { onToggle() }
            .border(
                width = if (isSelected) 1.5.dp else 0.dp,
                color = if (isSelected) CyanAccent else Color.Transparent,
                shape = RoundedCornerShape(14.dp)
            )
            .testTag("file_item_${file.id}"),
        colors = CardDefaults.cardColors(
            containerColor = if (isSelected) Color(0xFF162544) else DarkSurface
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            val icon: ImageVector = when (file.category) {
                FileCategory.APP -> Icons.Default.Android
                FileCategory.PHOTO -> Icons.Default.Image
                FileCategory.VIDEO -> Icons.Default.Videocam
                FileCategory.AUDIO -> Icons.Default.Audiotrack
                FileCategory.DOCUMENT, FileCategory.OTHER -> Icons.Default.Description
            }
            val iconTint = when (file.category) {
                FileCategory.APP -> SuccessGreen
                FileCategory.PHOTO -> CyanAccent
                FileCategory.VIDEO -> Color(0xFFF59E0B)
                FileCategory.AUDIO -> Color(0xFFEC4899)
                FileCategory.DOCUMENT, FileCategory.OTHER -> ElectricBlue
            }

            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFF0F172A)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = iconTint,
                    modifier = Modifier.size(24.dp)
                )
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = file.name,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = Color.White,
                    maxLines = 1
                )
                Text(
                    text = file.formattedSize,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFF94A3B8),
                    fontSize = 11.sp
                )
            }

            Checkbox(
                checked = isSelected,
                onCheckedChange = { onToggle() },
                colors = CheckboxDefaults.colors(
                    checkedColor = CyanAccent,
                    checkmarkColor = Color.Black,
                    uncheckedColor = Color(0xFF475569)
                ),
                modifier = Modifier.testTag("checkbox_${file.id}")
            )
        }
    }
}

@Composable
fun SurfaceBottomBar(
    selectedCount: Int,
    formattedSize: String,
    onClear: () -> Unit,
    onSend: () -> Unit,
    onShareExternal: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("selection_bottom_bar"),
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF131D31)),
        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "$selectedCount ملف محدد",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "($formattedSize)",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CyanAccent,
                        fontWeight = FontWeight.Bold
                    )
                }
                Text(
                    text = "مسح التحديد",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFFEF4444),
                    modifier = Modifier
                        .clickable { onClear() }
                        .padding(top = 2.dp)
                )
            }

            Column(horizontalAlignment = Alignment.End) {
                Button(
                    onClick = onSend,
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.testTag("send_selected_button")
                ) {
                    Icon(imageVector = Icons.Default.Send, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("إرسال عبر التطبيق", fontWeight = FontWeight.Bold, color = Color.White)
                }
                TextButton(onClick = onShareExternal, modifier = Modifier.testTag("share_external_apps_button")) {
                    Text("مشاركة مع SHAREit / Zapya", color = CyanAccent, fontSize = 11.sp)
                }
            }
        }
    }
}
