package com.example.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Devices
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.PhoneIphone
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.model.PeerDevice
import com.example.ui.theme.CyanAccent
import com.example.ui.theme.ElectricBlue

@Composable
fun RadarView(
    modifier: Modifier = Modifier,
    isScanning: Boolean = true,
    peers: List<PeerDevice> = emptyList(),
    onPeerSelected: (PeerDevice) -> Unit
) {
    val infiniteTransition = rememberInfiniteTransition(label = "radar_anim")
    
    val rotation by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(3000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "radar_rotation"
    )

    val pulse1 by infiniteTransition.animateFloat(
        initialValue = 0.2f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(2400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "pulse1"
    )

    val pulse2 by infiniteTransition.animateFloat(
        initialValue = 0.2f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(2400, delayMillis = 800, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "pulse2"
    )

    Box(
        modifier = modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
    ) {
        // Radar Concentric Circles & Sweep
        Canvas(modifier = Modifier.size(280.dp)) {
            val center = this.center
            val maxRadius = size.minDimension / 2

            // Static rings
            drawCircle(
                color = ElectricBlue.copy(alpha = 0.2f),
                radius = maxRadius * 0.35f,
                style = Stroke(width = 2f)
            )
            drawCircle(
                color = ElectricBlue.copy(alpha = 0.25f),
                radius = maxRadius * 0.7f,
                style = Stroke(width = 2f)
            )
            drawCircle(
                color = ElectricBlue.copy(alpha = 0.3f),
                radius = maxRadius,
                style = Stroke(width = 2.5f)
            )

            // Animated pulsing wave rings
            if (isScanning) {
                drawCircle(
                    color = CyanAccent.copy(alpha = (1f - pulse1) * 0.5f),
                    radius = maxRadius * pulse1,
                    style = Stroke(width = 3f)
                )
                drawCircle(
                    color = CyanAccent.copy(alpha = (1f - pulse2) * 0.5f),
                    radius = maxRadius * pulse2,
                    style = Stroke(width = 3f)
                )
            }
        }

        // Rotating radar beam
        if (isScanning) {
            Box(
                modifier = Modifier
                    .size(280.dp)
                    .rotate(rotation)
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val brush = Brush.sweepGradient(
                        0.0f to Color.Transparent,
                        0.75f to Color.Transparent,
                        1.0f to CyanAccent.copy(alpha = 0.45f)
                    )
                    drawCircle(brush = brush, radius = size.minDimension / 2)
                }
            }
        }

        // Center Device Avatar
        Box(
            modifier = Modifier
                .size(68.dp)
                .clip(CircleShape)
                .background(
                    Brush.radialGradient(
                        listOf(ElectricBlue, Color(0xFF1E3A8A))
                    )
                )
                .border(2.dp, CyanAccent, CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Default.PhoneAndroid,
                contentDescription = "My Device",
                tint = Color.White,
                modifier = Modifier.size(32.dp)
            )
        }

        // Detected Peers placed around radar
        peers.forEachIndexed { index, peer ->
            val angleDeg = (index * 75.0 + 45.0)
            val angleRad = Math.toRadians(angleDeg)
            val radius = 105.0
            val xOffset = (radius * Math.cos(angleRad)).toInt().dp
            val yOffset = (radius * Math.sin(angleRad)).toInt().dp

            Column(
                modifier = Modifier
                    .offset(x = xOffset, y = yOffset)
                    .clip(CircleShape)
                    .clickable { onPeerSelected(peer) }
                    .padding(4.dp)
                    .testTag("peer_item_${peer.id}"),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .size(52.dp)
                        .clip(CircleShape)
                        .background(CyanAccent)
                        .border(2.dp, Color.White, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    val icon = if (peer.deviceType.contains("iOS", ignoreCase = true) || peer.name.contains("iPhone", ignoreCase = true)) {
                        Icons.Default.PhoneIphone
                    } else if (peer.deviceType.contains("PC", ignoreCase = true)) {
                        Icons.Default.Devices
                    } else {
                        Icons.Default.PhoneAndroid
                    }
                    Icon(
                        imageVector = icon,
                        contentDescription = peer.name,
                        tint = Color.Black,
                        modifier = Modifier.size(28.dp)
                    )
                }
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = peer.name.take(12),
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                    fontSize = 11.sp
                )
                Text(
                    text = peer.ipAddress,
                    style = MaterialTheme.typography.labelSmall,
                    color = CyanAccent,
                    fontSize = 9.sp
                )
            }
        }
    }
}
