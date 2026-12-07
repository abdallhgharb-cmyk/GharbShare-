import { FileCategory } from '../types';

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function formatSpeed(mbps: number): string {
  if (mbps >= 1000) {
    return `${(mbps / 1000).toFixed(1)} GB/s`;
  }
  return `${mbps.toFixed(1)} MB/s`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0 ثانية';
  if (seconds < 60) return `${Math.ceil(seconds)} ثانية`;
  const mins = Math.floor(seconds / 60);
  const remainingSecs = Math.ceil(seconds % 60);
  return `${mins} دقيقة ${remainingSecs > 0 ? `و ${remainingSecs} ثانية` : ''}`;
}

export function formatDateTime(timestamp: number, lang: 'ar' | 'en' = 'ar'): string {
  const date = new Date(timestamp);
  const locale = lang === 'ar' ? 'ar-SA' : 'en-US';
  return date.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(timestamp: number, lang: 'ar' | 'en' = 'ar'): string {
  return formatDateTime(timestamp, lang);
}

export function detectCategory(fileName: string, mimeType?: string): FileCategory {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'heic', 'bmp'].includes(ext) || mimeType?.startsWith('image/')) {
    return 'photos';
  }
  if (['mp4', 'mkv', 'avi', 'mov', 'webm', '3gp', 'flv'].includes(ext) || mimeType?.startsWith('video/')) {
    return 'videos';
  }
  if (['mp3', 'wav', 'aac', 'flac', 'm4a', 'ogg', 'opus'].includes(ext) || mimeType?.startsWith('audio/')) {
    return 'music';
  }
  if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'csv'].includes(ext) || mimeType?.includes('pdf') || mimeType?.includes('document')) {
    return 'docs';
  }
  if (['apk', 'xapk', 'aab', 'exe', 'msi', 'dmg', 'pkg', 'deb', 'app'].includes(ext)) {
    return 'apps';
  }
  return 'all';
}
