package com.example.data

import android.media.AudioManager
import android.media.ToneGenerator
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Centralized Sound Manager for playing distinct audio notification tones
 * when file transfers start, finish, pause, resume, or cancel.
 */
object SoundManager {
    private var toneGenerator: ToneGenerator? = null

    init {
        try {
            toneGenerator = ToneGenerator(AudioManager.STREAM_MUSIC, 90)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    /** Plays a high double-beep rising tone when transfer starts */
    fun playStart() {
        playTones(intArrayOf(ToneGenerator.TONE_PROP_BEEP, ToneGenerator.TONE_PROP_BEEP2), 100)
    }

    /** Plays a pleasant 3-tone chime sequence when transfer completes successfully */
    fun playFinish() {
        playTones(intArrayOf(ToneGenerator.TONE_PROP_ACK, ToneGenerator.TONE_CDMA_CONFIRM, ToneGenerator.TONE_PROP_BEEP2), 120)
    }

    /** Plays a descending warning tone when transfer is paused */
    fun playPause() {
        playTones(intArrayOf(ToneGenerator.TONE_PROP_NACK, ToneGenerator.TONE_SUP_ERROR), 150)
    }

    /** Plays a crisp double chirp when transfer resumes */
    fun playResume() {
        playTones(intArrayOf(ToneGenerator.TONE_PROP_BEEP2, ToneGenerator.TONE_PROP_ACK), 110)
    }

    /** Plays a distinct error buzz tone when transfer is cancelled */
    fun playCancel() {
        playTones(intArrayOf(ToneGenerator.TONE_SUP_ERROR, ToneGenerator.TONE_PROP_NACK), 180)
    }

    private fun playTones(tones: IntArray, durationMs: Long) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                for (tone in tones) {
                    toneGenerator?.startTone(tone, durationMs.toInt())
                    delay(durationMs + 30)
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }
}

/** Legacy alias for backwards compatibility */
object SoundEffects {
    fun playStartSound() = SoundManager.playStart()
    fun playCompleteSound() = SoundManager.playFinish()
    fun playPauseSound() = SoundManager.playPause()
    fun playResumeSound() = SoundManager.playResume()
    fun playCancelSound() = SoundManager.playCancel()
}
