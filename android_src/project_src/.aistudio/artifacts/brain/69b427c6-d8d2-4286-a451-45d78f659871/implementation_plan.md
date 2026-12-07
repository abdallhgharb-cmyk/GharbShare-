# Pause/Resume, File Picker & Transfer History Implementation Plan

Add Pause/Resume transfer controls with amber progress styling on double-tap, system document file picker integration for multi-file selection, and a tabbed Sent vs Received Transfer History screen in Jetpack Compose.

## User Review & Critical Decisions

> [!IMPORTANT]
> - **Pause/Resume Control**: Double tap on progress gauge toggles pause/resume, turning the progress arc amber.
> - **File Picker**: System Document Picker (`ActivityResultContracts.OpenMultipleDocuments`) integrated into File Selector.
> - **Transfer History**: Tabbed filter ("الكل" / "المُرسلة" / "المستلمة") separating sent and received records with timestamps, sizes, and status.

## 1. Overview & Core Concept

- **What It Does**: Allows users to pause and resume ongoing file transfers with visual state indication (amber arc), pick multiple arbitrary files from local storage via the system document picker, and view a comprehensive history of both sent and received transfers.
- **Key Value**: Enhanced user control over transfers, flexible file selection, and persistent audit trail of all transfer operations.

## 2. User Experience & Visual Design

- **Visual Identity & Theme**:
  - *Pause State*: Amber accent (`#F59E0B`) on progress arc and status badge when paused.
  - *File Picker*: Native document picker integration button in `FileSelectorScreen`.
  - *History Screen*: Tab row for "الكل" (All), "المُرسلة" (Sent), and "المستلمة" (Received) with status badges, timestamps, and size formatting.
- **Key Flows**:
  1. During active transfer -> Double tap circular progress gauge -> state toggles between transferring and paused (amber arc).
  2. In file selector -> Tap "اختيار ملفات من الذاكرة" -> Android Document Picker opens -> Selected files added to queue.
  3. Open History -> Switch between tabs to review past sent/received files.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1**: Implement pause/resume synchronization in `TransferSender` and `TransferServer` chunk loops using a coroutine mutex/state flag.
  - *Why*: Ensures clean cancellation or suspension of byte streaming without socket drops.
- **Decision 2**: Use `ActivityResultContracts.OpenMultipleDocuments` for system file selection.
  - *Why*: Standard, robust Android API for picking arbitrary documents across storage providers.

## 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────┐
│                   ShareViewModel                       │
└───────────┬────────────────┬───────────────────┬───────┘
            │                │                   │
            ▼                ▼                   ▼
     ┌──────────────┐ ┌──────────────┐    ┌──────────────┐
     │ Transfer     │ │ Document     │    │ HistoryTabs  │
     │ Pause/Resume │ │ Picker Intent│    │ & Filter     │
     └──────────────┘ └──────────────┘    └──────────────┘
```

- **Data Models**: Updated `TransferRecord` with pause state and history log repository.
- **Key Components**:
  - `SpeedometerGauge.kt`: Added `pointerInput` detector for double-tap pause/resume and amber styling.
  - `FileSelectorScreen.kt`: Added system document picker launcher for multi-file selection.
  - `HistoryScreen.kt`: Added tabbed filter for Sent vs Received items.
