package com.example.ui.screens

import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.viewmodel.ShareViewModel
import com.journeyapps.barcodescanner.BarcodeCallback
import com.journeyapps.barcodescanner.BarcodeResult
import com.journeyapps.barcodescanner.CompoundBarcodeView

@Composable
fun QrScannerScreen(
    viewModel: ShareViewModel,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var hasHandledScan by remember { mutableStateOf(false) }

    val barcodeView = remember {
        CompoundBarcodeView(context).apply {
            resume()
        }
    }

    DisposableEffect(lifecycleOwner) {
        barcodeView.resume()
        onDispose {
            barcodeView.pause()
        }
    }

    Scaffold(modifier = modifier.fillMaxSize()) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues),
            contentAlignment = Alignment.Center
        ) {
            AndroidView(
                factory = { barcodeView },
                modifier = Modifier.fillMaxSize()
            ) { view ->
                view.decodeContinuous(object : BarcodeCallback {
                    override fun barcodeResult(result: BarcodeResult?) {
                        if (hasHandledScan) return
                        val raw = result?.text?.trim().orEmpty()
                        if (raw.isEmpty()) return

                        val parsedHost = try {
                            if (raw.contains("://")) {
                                Uri.parse(raw).host
                            } else {
                                raw.substringAfterLast("/").substringBefore(":").substringBefore("?")
                            }
                        } catch (_: Exception) {
                            null
                        }

                        if (!parsedHost.isNullOrBlank()) {
                            hasHandledScan = true
                            view.pause()
                            viewModel.connectByManualIp(parsedHost)
                        }
                    }
                })
            }

            // Viewfinder Overlay
            Canvas(modifier = Modifier.fillMaxSize()) {
                val canvasWidth = size.width
                val canvasHeight = size.height
                val viewfinderSize = 250.dp.toPx()
                val left = (canvasWidth - viewfinderSize) / 2
                val top = (canvasHeight - viewfinderSize) / 2

                drawRect(
                    color = Color.Black.copy(alpha = 0.5f),
                    size = Size(canvasWidth, canvasHeight)
                )
                drawRoundRect(
                    color = Color.Transparent,
                    topLeft = Offset(left, top),
                    size = Size(viewfinderSize, viewfinderSize),
                    cornerRadius = CornerRadius(20.dp.toPx(), 20.dp.toPx()),
                    blendMode = BlendMode.Clear
                )
            }

            // Top Back Navigation Button
            IconButton(
                onClick = { viewModel.navigateBack() },
                colors = IconButtonDefaults.iconButtonColors(
                    containerColor = Color.Black.copy(alpha = 0.55f),
                    contentColor = Color.White
                ),
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(16.dp)
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "رجوع"
                )
            }

            Text(
                text = "وجه الكاميرا نحو رمز QR للاتصال المباشر",
                color = Color.White,
                fontSize = 16.sp,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(32.dp)
            )
        }
    }
}
