package com.example.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.theme.CyanAccent
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.SuccessGreen

@Composable
fun SpeedometerGauge(
    speedBps: Long,
    progress: Float,
    isPaused: Boolean = false,
    speedHistory: List<Long> = emptyList(),
    onDoubleTap: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val animatedProgress by animateFloatAsState(targetValue = progress.coerceIn(0f, 1f), label = "prog")
    val mbps = speedBps.toDouble() / (1024 * 1024)
    val speedText = if (isPaused) "متوقف مؤقتاً" else if (mbps >= 1.0) "%.1f".format(mbps) else "%.0f".format(speedBps.toDouble() / 1024)
    val unitText = if (isPaused) "Paused" else if (mbps >= 1.0) "MB/s" else "KB/s"
    val arcColor = if (isPaused) Color(0xFFF59E0B) else CyanAccent

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier
    ) {
        Box(
            modifier = Modifier
                .size(190.dp)
                .pointerInput(Unit) {
                    detectTapGestures(
                        onDoubleTap = { onDoubleTap() }
                    )
                },
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.fillMaxSize().padding(12.dp)) {
                val strokeWidth = 14.dp.toPx()
                val startAngle = 140f
                val sweepTotal = 260f

                // Background Track
                drawArc(
                    color = Color(0xFF1E293B),
                    startAngle = startAngle,
                    sweepAngle = sweepTotal,
                    useCenter = false,
                    style = Stroke(width = strokeWidth, cap = StrokeCap.Round)
                )

                // Dynamic Gradient Progress Arc or Amber when paused
                val activeSweep = sweepTotal * animatedProgress
                if (activeSweep > 0) {
                    if (isPaused) {
                        drawArc(
                            color = Color(0xFFF59E0B),
                            startAngle = startAngle,
                            sweepAngle = activeSweep,
                            useCenter = false,
                            style = Stroke(width = strokeWidth, cap = StrokeCap.Round)
                        )
                    } else {
                        drawArc(
                            brush = Brush.horizontalGradient(
                                listOf(ElectricBlue, CyanAccent, SuccessGreen)
                            ),
                            startAngle = startAngle,
                            sweepAngle = activeSweep,
                            useCenter = false,
                            style = Stroke(width = strokeWidth, cap = StrokeCap.Round)
                        )
                    }
                }
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = if (isPaused) "PAUSED (انقر مرتين للاستئناف)" else "${(animatedProgress * 100).toInt()}%",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = arcColor,
                    fontSize = if (isPaused) 10.sp else 14.sp
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = speedText,
                    style = MaterialTheme.typography.headlineLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White,
                    fontSize = if (isPaused) 22.sp else 32.sp
                )
                Text(
                    text = unitText,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF94A3B8),
                    fontSize = 12.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        // Sparkline graph beneath the circular gauge
        if (speedHistory.size > 1) {
            SpeedSparklineGraph(
                speedSamples = speedHistory,
                isPaused = isPaused,
                modifier = Modifier
                    .fillMaxWidth(0.85f)
                    .height(42.dp)
            )
        }
    }
}

@Composable
fun SpeedSparklineGraph(
    speedSamples: List<Long>,
    isPaused: Boolean,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0xFF131D31))
            .padding(horizontal = 8.dp, vertical = 6.dp)
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            if (speedSamples.isEmpty()) return@Canvas

            val width = size.width
            val height = size.height
            val maxSpeed = (speedSamples.maxOrNull() ?: 1L).coerceAtLeast(1L).toFloat()

            val points = speedSamples.takeLast(30)
            val stepX = width / (points.size - 1).coerceAtLeast(1)

            val path = Path()
            val fillPath = Path()

            points.forEachIndexed { index, sample ->
                val x = index * stepX
                val y = height - ((sample.toFloat() / maxSpeed) * (height * 0.85f))
                if (index == 0) {
                    path.moveTo(x, y)
                    fillPath.moveTo(x, height)
                    fillPath.lineTo(x, y)
                } else {
                    path.lineTo(x, y)
                    fillPath.lineTo(x, y)
                }
            }

            fillPath.lineTo((points.size - 1) * stepX, height)
            fillPath.close()

            // Draw filled gradient under line
            val fillGradient = Brush.verticalGradient(
                colors = listOf(
                    if (isPaused) Color(0xFFF59E0B).copy(alpha = 0.35f) else CyanAccent.copy(alpha = 0.35f),
                    Color.Transparent
                )
            )
            drawPath(fillPath, brush = fillGradient)

            // Draw line
            val lineColor = if (isPaused) Color(0xFFF59E0B) else CyanAccent
            drawPath(
                path = path,
                color = lineColor,
                style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
            )
        }
    }
}
