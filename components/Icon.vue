<script setup lang="ts">
// Thin wrapper over lucide-vue-next so views reference icons by kebab-case name.
import {
  QrCode, Scan, Camera, Image, FileText, Copy, ExternalLink, Package, History,
  Trash2, X, FolderOpen, AlertCircle, Aperture, SwitchCamera, LogIn, LogOut,
  LayoutGrid, Shield, Users, KeyRound, UserPlus, Plus, Pencil, ArrowLeft,
  LoaderCircle, Zap, Check,
  // Platform v2
  Bell, ChevronRight, ChevronDown, Warehouse, PackagePlus, Truck,
  ClipboardCheck, Search, ScanBarcode, BarChart3, ListTodo, House,
  Ellipsis, CircleCheck, TriangleAlert, PackageX, TrendingUp,
  ArrowRightLeft, ScrollText, SlidersHorizontal, WifiOff, RefreshCw,
  CalendarDays, Keyboard, Boxes, Info, LayoutList, Grid2x2, Minus,
  CirclePlus, ClipboardList, SquarePen,
} from 'lucide-vue-next';

const props = withDefaults(defineProps<{ name?: string; size?: number }>(), {
  name: 'qr-code',
  size: 20,
});

const map: Record<string, any> = {
  'qr-code': QrCode, scan: Scan, camera: Camera, image: Image, 'file-text': FileText,
  copy: Copy, 'external-link': ExternalLink, package: Package, history: History,
  'trash-2': Trash2, x: X, 'folder-open': FolderOpen, 'alert-circle': AlertCircle,
  aperture: Aperture, 'switch-camera': SwitchCamera, 'log-in': LogIn, 'log-out': LogOut,
  'layout-grid': LayoutGrid, shield: Shield, users: Users, 'key-round': KeyRound,
  'user-plus': UserPlus, plus: Plus, pencil: Pencil, 'arrow-left': ArrowLeft,
  loader: LoaderCircle, zap: Zap, check: Check,
  bell: Bell, 'chevron-right': ChevronRight, 'chevron-down': ChevronDown,
  warehouse: Warehouse, 'package-plus': PackagePlus, truck: Truck,
  'clipboard-check': ClipboardCheck, search: Search, 'scan-barcode': ScanBarcode,
  'bar-chart-3': BarChart3, 'list-todo': ListTodo, house: House,
  ellipsis: Ellipsis, 'circle-check': CircleCheck, 'triangle-alert': TriangleAlert,
  'package-x': PackageX, 'trending-up': TrendingUp, 'arrow-right-left': ArrowRightLeft,
  'scroll-text': ScrollText, 'sliders-horizontal': SlidersHorizontal,
  'wifi-off': WifiOff, 'refresh-cw': RefreshCw, 'calendar-days': CalendarDays,
  keyboard: Keyboard, boxes: Boxes, info: Info, 'layout-list': LayoutList,
  'grid-2x2': Grid2x2, minus: Minus, 'circle-plus': CirclePlus,
  'clipboard-list': ClipboardList, 'square-pen': SquarePen,
};

const cmp = computed(() => map[props.name] || QrCode);
</script>

<template>
  <component :is="cmp" :size="size" />
</template>
