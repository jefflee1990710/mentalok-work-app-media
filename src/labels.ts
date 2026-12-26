/** @module workmedia/labels — Work language tags with OS fallback. */
export const labels = {
  en:'Open file|Play local media|Loading…|Unable to complete action|Offline|Start (s)|End (s)|Play range|Save PNG|Subtitles|Marker|Add marker|Remove|Speed|Play|Pause|Volume|Mute|Unmute|Settings|Enter fullscreen|Exit fullscreen|Replay|Loop|Normal|Preview'.split('|'),
  'zh-Hant':'開啟檔案|播放本機影音|讀取中…|無法完成操作|離線播放|開始（秒）|結束（秒）|播放片段|儲存 PNG|字幕|標記|新增標記|移除|速度|播放|暫停|音量|靜音|取消靜音|設定|進入全螢幕|離開全螢幕|重播|循環|正常|預覽'.split('|'),
  'zh-Hans':'打开文件|播放本地影音|读取中…|无法完成操作|离线播放|开始（秒）|结束（秒）|播放片段|保存 PNG|字幕|标记|添加标记|移除|速度|播放|暂停|音量|静音|取消静音|设置|进入全屏|退出全屏|重播|循环|正常|预览'.split('|'),
  ja:'ファイルを開く|ローカル再生|読み込み中…|操作できません|オフライン|開始（秒）|終了（秒）|区間再生|PNG を保存|字幕|マーカー|マーカー追加|削除|速度|再生|一時停止|音量|消音|消音解除|設定|全画面表示|全画面終了|再再生|ループ|標準|プレビュー'.split('|'),
  ko:'파일 열기|로컬 미디어 재생|불러오는 중…|작업 실패|오프라인|시작(초)|종료(초)|구간 재생|PNG 저장|자막|마커|마커 추가|삭제|속도|재생|일시 정지|음량|음소거|음소거 해제|설정|전체 화면|전체 화면 종료|다시 재생|반복|보통|미리보기'.split('|'),
  es:'Abrir archivo|Reproducir archivo local|Cargando…|No se pudo completar la acción|Sin conexión|Inicio (s)|Fin (s)|Reproducir tramo|Guardar PNG|Subtítulos|Marcador|Añadir marcador|Eliminar|Velocidad|Reproducir|Pausa|Volumen|Silenciar|Activar sonido|Ajustes|Pantalla completa|Salir de pantalla completa|Repetir|Bucle|Normal|Vista previa'.split('|'),
  fr:'Ouvrir un fichier|Lire un média local|Chargement…|Échec de l’action|Hors ligne|Début (s)|Fin (s)|Lire l’extrait|Enregistrer PNG|Sous-titres|Repère|Ajouter un repère|Supprimer|Vitesse|Lire|Pause|Volume|Couper le son|Activer le son|Réglages|Plein écran|Quitter le plein écran|Relire|Boucle|Normal|Aperçu'.split('|'),
  de:'Datei öffnen|Lokale Medien abspielen|Laden…|Aktion fehlgeschlagen|Offline|Start (s)|Ende (s)|Abschnitt abspielen|PNG speichern|Untertitel|Marke|Marke setzen|Entfernen|Geschwindigkeit|Abspielen|Pause|Lautstärke|Stumm|Ton an|Einstellungen|Vollbild|Vollbild verlassen|Erneut abspielen|Schleife|Normal|Vorschau'.split('|'),
  pt:'Abrir arquivo|Reproduzir mídia local|Carregando…|Não foi possível concluir a ação|Offline|Início (s)|Fim (s)|Reproduzir trecho|Salvar PNG|Legendas|Marcador|Adicionar marcador|Remover|Velocidade|Reproduzir|Pausar|Volume|Silenciar|Ativar som|Configurações|Tela cheia|Sair da tela cheia|Repetir|Ciclo|Normal|Prévia'.split('|'),
  vi:'Mở tệp|Phát tệp cục bộ|Đang tải…|Không thể hoàn thành|Ngoại tuyến|Bắt đầu (giây)|Kết thúc (giây)|Phát đoạn|Lưu PNG|Phụ đề|Dấu mốc|Thêm dấu mốc|Xóa|Tốc độ|Phát|Tạm dừng|Âm lượng|Tắt tiếng|Bật tiếng|Cài đặt|Toàn màn hình|Thoát toàn màn hình|Phát lại|Lặp|Bình thường|Xem trước'.split('|'),
  th:'เปิดไฟล์|เล่นสื่อในเครื่อง|กำลังโหลด…|ดำเนินการไม่สำเร็จ|ออฟไลน์|เริ่ม (วิ)|จบ (วิ)|เล่นช่วง|บันทึก PNG|คำบรรยาย|จุดกำกับ|เพิ่มจุดกำกับ|ลบ|ความเร็ว|เล่น|หยุดชั่วคราว|ระดับเสียง|ปิดเสียง|เปิดเสียง|ตั้งค่า|เต็มจอ|ออกจากเต็มจอ|เล่นอีกครั้ง|วนซ้ำ|ปกติ|ตัวอย่าง'.split('|'),
  id:'Buka berkas|Putar media lokal|Memuat…|Tindakan gagal|Luring|Awal (d)|Akhir (d)|Putar bagian|Simpan PNG|Takarir|Penanda|Tambah penanda|Hapus|Kecepatan|Putar|Jeda|Volume|Bisukan|Aktifkan suara|Pengaturan|Layar penuh|Keluar layar penuh|Putar ulang|Ulangi|Normal|Pratinjau'.split('|')
};
export function localeFor(tag:string):keyof typeof labels {
  const base=tag.toLowerCase().replaceAll('_','-').split('-')[0];
  if(base==='zh') return /-(hant|tw|hk|mo)\b/i.test(tag.replaceAll('_','-'))?'zh-Hant':'zh-Hans';
  return Object.hasOwn(labels,base)?base as keyof typeof labels:'en';
}
export const locale=localeFor(typeof document==='undefined'?'en':document.documentElement.lang || navigator.language);
export const [openFile,title,loading,failed,offline,start,end,range,png,subtitles,marker,add,remove,speed,Play,Pause,Volume,Mute,Unmute,Settings,enter,exit,Replay,Loop,Normal,previewLabel]=labels[locale];
export const translations={Play,Pause,Volume,Mute,Unmute,Settings,Replay,Loop,Normal,Speed:speed,Captions:subtitles,'Enter Fullscreen':enter,'Exit Fullscreen':exit};
