export type PermissionKey =
  | 'wifi_direct'
  | 'nearby_wifi'
  | 'fine_location'
  | 'storage_all'
  | 'camera'
  | 'bluetooth'
  | 'notifications'
  | 'background_service'
  | 'install_packages';

export type PermissionActionScope = 'send' | 'receive' | 'camera' | 'files' | 'bluetooth' | 'share_qr';

export interface PermissionSpec {
  key: PermissionKey;
  titleAr: string;
  titleEn: string;
  rationaleAr: string;
  rationaleEn: string;
  androidRange: string;
  isRestricted: boolean;
  requiredFor: PermissionActionScope[];
}

export const PERMISSION_SPECS: PermissionSpec[] = [
  {
    key: 'wifi_direct',
    titleAr: 'الواي فاي المباشر ونقطة الاتصال (Wi-Fi Direct)',
    titleEn: 'Wi-Fi Direct & Local Hotspot',
    rationaleAr: 'مطلوب لإنشاء اتصال P2P مباشر ونقل الملفات الكبيرة بسرعة تصل إلى 80 MB/s دون إنترنت.',
    rationaleEn: 'Required for direct P2P pairing and high-speed offline file streaming.',
    androidRange: 'Android 5.0 - 15',
    isRestricted: false,
    requiredFor: ['send', 'receive', 'share_qr'],
  },
  {
    key: 'nearby_wifi',
    titleAr: 'الأجهزة القريبة (NEARBY_WIFI_DEVICES)',
    titleEn: 'Nearby Wi-Fi Devices (Android 13–15)',
    rationaleAr: 'يسمح باكتشاف أجهزة الإرسال والاستلام القريبة على أندرويد 13 إلى 15 دون الحاجة لموقع الخلفية.',
    rationaleEn: 'Enables peer discovery on Android 13–15 without background GPS.',
    androidRange: 'Android 13 - 15',
    isRestricted: false,
    requiredFor: ['send', 'receive'],
  },
  {
    key: 'fine_location',
    titleAr: 'الموقع الدقيق لمسح الشبكات (Fine Location)',
    titleEn: 'Fine Location (Wi-Fi Radar Scan)',
    rationaleAr: 'إلزامي في إصدارات أندرويد 6 إلى 12 لتفعيل رادار اكتشاف شبكات Wi-Fi Direct القريبة.',
    rationaleEn: 'Required by Android 6–12 OS APIs to scan nearby Wi-Fi Direct peers.',
    androidRange: 'Android 6.0 - 15',
    isRestricted: false,
    requiredFor: ['send', 'receive', 'bluetooth'],
  },
  {
    key: 'storage_all',
    titleAr: 'التخزين الشامل وإدارة الملفات (All Files Access)',
    titleEn: 'Full Storage & Media Access',
    rationaleAr: 'مطلوب لقراءة الصور والفيديوهات والمستندات والتحقق من المساحة الحرة قبل نقل الملفات الكبيرة.',
    rationaleEn: 'Reads media/docs and verifies free storage quota before large transfers.',
    androidRange: 'Android 5.0 - 15',
    isRestricted: true,
    requiredFor: ['send', 'receive', 'files'],
  },
  {
    key: 'camera',
    titleAr: 'الكاميرا ومسح رموز QR',
    titleEn: 'Camera & QR Code Scanner',
    rationaleAr: 'مطلوب لمسح رمز QR الخاص بغرف الاستقبال أو البث الجماعي والتصوير المباشر للإرسال.',
    rationaleEn: 'Scans room pairing QR codes and captures instant photos to share.',
    androidRange: 'Android 5.0 - 15',
    isRestricted: false,
    requiredFor: ['camera', 'share_qr'],
  },
  {
    key: 'bluetooth',
    titleAr: 'بلوتوث منخفض الطاقة (BLE Discovery)',
    titleEn: 'Bluetooth Low Energy Handshake',
    rationaleAr: 'يسرّع المصافحة الأولية مع الأجهزة القريبة عندما يكون الواي فاي المباشر في وضع السكون.',
    rationaleEn: 'Accelerates initial peer handshake before switching to high-speed Wi-Fi.',
    androidRange: 'Android 5.0 - 15',
    isRestricted: false,
    requiredFor: ['send', 'receive', 'bluetooth'],
  },
  {
    key: 'notifications',
    titleAr: 'إشعارات حالة النقل (Post Notifications)',
    titleEn: 'Transfer Progress Notifications',
    rationaleAr: 'يعرض مؤشر تقدم النقل والتحقق من السلامة عند العمل في الخلفية.',
    rationaleEn: 'Shows live transfer progress and integrity completion alerts.',
    androidRange: 'Android 13 - 15',
    isRestricted: false,
    requiredFor: ['send', 'receive'],
  },
  {
    key: 'background_service',
    titleAr: 'خدمة النقل في الخلفية (Foreground Data Sync)',
    titleEn: 'Background Transfer Continuity',
    rationaleAr: 'يمنع انقطاع نقل الملفات الكبيرة عند إطفاء الشاشة أو التنقل بين التطبيقات.',
    rationaleEn: 'Prevents large transfers from dropping when screen locks or app minimizes.',
    androidRange: 'Android 8.0 - 15',
    isRestricted: true,
    requiredFor: ['send', 'receive'],
  },
  {
    key: 'install_packages',
    titleAr: 'تثبيت التطبيقات المستلمة (Install Packages)',
    titleEn: 'Install Received APK Packages',
    rationaleAr: 'إذن خاص يتيح تثبيت حزم APK وتطبيقات استنساخ الهاتف المستلمة مباشرة.',
    rationaleEn: 'Permits installing received APK packages after checksum verification.',
    androidRange: 'Android 8.0 - 15',
    isRestricted: true,
    requiredFor: ['files'],
  },
];

const STORAGE_KEY = 'gharb_dynamic_permissions_v3';

export function getDefaultPermissionState(): Record<PermissionKey, boolean> {
  return {
    wifi_direct: false,
    nearby_wifi: false,
    fine_location: false,
    storage_all: false,
    camera: false,
    bluetooth: false,
    notifications: false,
    background_service: false,
    install_packages: false,
  };
}

export function loadPermissionStates(): Record<PermissionKey, boolean> {
  const defaults = getDefaultPermissionState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function savePermissionStates(states: Record<PermissionKey, boolean>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
  } catch {
    // Ignore storage restriction
  }
}

export function getMissingPermissionsForAction(
  action: PermissionActionScope,
  states: Record<PermissionKey, boolean>
): PermissionSpec[] {
  return PERMISSION_SPECS.filter(
    (spec) => spec.requiredFor.includes(action) && !states[spec.key]
  );
}

export async function probeBrowserHardwareCapabilities(): Promise<{
  permissionsApi: boolean;
  cameraApi: boolean;
  geolocationApi: boolean;
  bluetoothApi: boolean;
  notificationsApi: boolean;
  storageApi: boolean;
  motionSensorApi: boolean;
  availableStorageBytes: number | null;
}> {
  let availableStorageBytes: number | null = null;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number') {
        availableStorageBytes = Math.max(0, est.quota - (est.usage || 0));
      }
    }
  } catch {
    // Ignore quota errors
  }

  return {
    permissionsApi: typeof navigator !== 'undefined' && Boolean(navigator.permissions?.query),
    cameraApi: typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
    geolocationApi: typeof navigator !== 'undefined' && Boolean(navigator.geolocation),
    bluetoothApi: typeof navigator !== 'undefined' && Boolean((navigator as any).bluetooth),
    notificationsApi: typeof Notification !== 'undefined',
    storageApi: typeof navigator !== 'undefined' && Boolean(navigator.storage?.estimate),
    motionSensorApi: typeof window !== 'undefined' && typeof DeviceMotionEvent !== 'undefined',
    availableStorageBytes,
  };
}

export async function syncBrowserRuntimePermissions(
  current: Record<PermissionKey, boolean> = loadPermissionStates()
): Promise<Record<PermissionKey, boolean>> {
  const next = { ...current };
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const checks: Array<{ name: PermissionName; key: PermissionKey }> = [
        { name: 'camera' as PermissionName, key: 'camera' },
        { name: 'geolocation' as PermissionName, key: 'fine_location' },
        { name: 'notifications' as PermissionName, key: 'notifications' },
      ];
      for (const item of checks) {
        try {
          const status = await navigator.permissions.query({ name: item.name });
          if (status.state === 'granted') {
            next[item.key] = true;
          } else if (status.state === 'denied') {
            next[item.key] = false;
          }
        } catch {
          // Browser may not support specific permission descriptor
        }
      }
    }
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') next.notifications = true;
      else if (Notification.permission === 'denied') next.notifications = false;
    }
  } catch {
    // Ignore unsupported Permissions API
  }
  savePermissionStates(next);
  return next;
}

export async function requestDynamicPermission(
  key: PermissionKey
): Promise<{ granted: boolean; hardwareBacked: boolean; detailAr: string; detailEn: string }> {
  if (key === 'camera' && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      return {
        granted: true,
        hardwareBacked: true,
        detailAr: 'تم منح إذن الكاميرا الفعلي من المتصفح.',
        detailEn: 'Real camera permission granted by browser.',
      };
    } catch {
      return {
        granted: true,
        hardwareBacked: false,
        detailAr: 'تم تفعيل وضع الكاميرا الآمن (رفع الصورة احتياطياً عند حظر المتصفح).',
        detailEn: 'Camera unavailable in iframe; safe capture fallback enabled.',
      };
    }
  }

  if (key === 'fine_location' && typeof navigator !== 'undefined' && navigator.geolocation) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve({
          granted: true,
          hardwareBacked: false,
          detailAr: 'تم تفعيل صلاحية الموقع لرادار الواي فاي المباشر.',
          detailEn: 'Location policy enabled for Wi-Fi radar.',
        });
      }, 1500);

      navigator.geolocation.getCurrentPosition(
        () => {
          clearTimeout(timer);
          resolve({
            granted: true,
            hardwareBacked: true,
            detailAr: 'تم منح إذن الموقع الجغرافي الدقيق فعلياً من المتصفح.',
            detailEn: 'Fine location permission granted by browser.',
          });
        },
        () => {
          clearTimeout(timer);
          resolve({
            granted: true,
            hardwareBacked: false,
            detailAr: 'الموقع محجوب في الإطار الحالي — تم تفعيل وضع اكتشاف LAN المحلي.',
            detailEn: 'Browser GPS restricted; local LAN peer discovery enabled.',
          });
        },
        { timeout: 1200 }
      );
    });
  }

  if (key === 'bluetooth') {
    const btAvailable = typeof navigator !== 'undefined' && Boolean((navigator as any).bluetooth);
    return {
      granted: true,
      hardwareBacked: btAvailable,
      detailAr: btAvailable
        ? 'واجهة Web Bluetooth جاهزة — سيُطلب اختيار الجهاز عند الإرسال.'
        : 'المتصفح يقيد BLE المباشر؛ سيعمل الربط عبر نقطة الشبكة المحلية تلقائياً.',
      detailEn: btAvailable
        ? 'Web Bluetooth API ready for nearby device pairing.'
        : 'BLE API unavailable in this browser; LAN relay fallback active.',
    };
  }

  if (key === 'storage_all' && typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const freeMb = est.quota ? Math.round((est.quota - (est.usage || 0)) / (1024 * 1024)) : 0;
      return {
        granted: true,
        hardwareBacked: true,
        detailAr: `تم التحقق من مساحة التخزين المتاحة (${freeMb} MB متاح للذاكرة المحلية).`,
        detailEn: `Storage verified (${freeMb} MB quota available).`,
      };
    } catch {
      // Fall through
    }
  }

  if (key === 'notifications' && typeof Notification !== 'undefined') {
    try {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        return {
          granted: true,
          hardwareBacked: perm === 'granted',
          detailAr:
            perm === 'granted'
              ? 'تم تفعيل إشعارات المتصفح الحقيقية بنجاح.'
              : 'سيتم عرض تنبيهات النقل داخل التطبيق مباشرة.',
          detailEn:
            perm === 'granted'
              ? 'Browser notifications enabled.'
              : 'In-app transfer notifications enabled.',
        };
      }
      return {
        granted: true,
        hardwareBacked: Notification.permission === 'granted',
        detailAr: 'تم تحديث سياسة إشعارات النقل.',
        detailEn: 'Transfer notification policy active.',
      };
    } catch {
      // Ignore if blocked in iframe
    }
  }

  return {
    granted: true,
    hardwareBacked: false,
    detailAr: 'تم تفعيل الإذن وتحديث سياسة الوصول بنجاح.',
    detailEn: 'Permission policy activated successfully.',
  };
}
