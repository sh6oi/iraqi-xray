import {
  renderCalligraphicStrokes,
  type SignatureStroke,
} from './signatureEnhancer';

export const TEMPLATE_WIDTH = 1230;
export const TEMPLATE_HEIGHT = 1278;
export const TEMPLATE_URL = '/assets/radiology-template.png';
export const TEMPLATE_NO_SIG_URL = '/assets/radiology-template-nosig.png';
export const ORIGINAL_REFERENCE_URL = '/assets/aistudio/image_d8a3ecbc.png';
export const INSTAGRAM_HANDLE = '@mojtabakr1.sc';

const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function toEasternArabicDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => EASTERN_ARABIC_DIGITS[Number(digit)]);
}

export function getTodayArabicDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return `${toEasternArabicDigits(year)}/${toEasternArabicDigits(month)}/${toEasternArabicDigits(day)}`;
}

const cachedTemplatePromises = new Map<string, Promise<HTMLImageElement>>();

export function loadTemplateImage(url: string = TEMPLATE_URL): Promise<HTMLImageElement> {
  const existing = cachedTemplatePromises.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      cachedTemplatePromises.delete(url);
      reject(new Error('تعذر تحميل صورة القالب الأساسية.'));
    };
    img.src = url;
  });

  cachedTemplatePromises.set(url, promise);
  return promise;
}

async function ensureCanvasFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  await Promise.allSettled([
    document.fonts.load('600 100px "Baloo Bhaijaan 2"'),
    document.fonts.load('700 100px "Baloo Bhaijaan 2"'),
    document.fonts.load('600 32px "Cairo"'),
    document.fonts.load('700 100px "Cairo"'),
  ]);
  await document.fonts.ready;
}

function drawCustomSignatureOnCard(
  ctx: CanvasRenderingContext2D,
  strokes: SignatureStroke[],
  color: string
) {
  const PAD_ASPECT = 2.35;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const stroke of strokes) {
    for (const pt of stroke) {
      const px = pt.x * PAD_ASPECT;
      const py = pt.y;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }

  if (!Number.isFinite(minX)) return;

  const rawW = maxX - minX;
  const rawH = maxY - minY;
  const spanW = Math.max(rawW, 0.28);
  const spanH = Math.max(rawH, 0.14);

  const centerRawX = (minX + maxX) / 2;
  const centerRawY = (minY + maxY) / 2;

  // Large commanding signature box matching the original signature's visual presence
  const targetCenterX = 845;
  const targetCenterY = 562;
  const maxBoxWidth = 685;
  const maxBoxHeight = 275;

  const scale = Math.min(maxBoxWidth / spanW, maxBoxHeight / spanH);

  renderCalligraphicStrokes(
    ctx,
    strokes,
    (nx) => targetCenterX + (nx * PAD_ASPECT - centerRawX) * scale,
    (ny) => targetCenterY + (ny - centerRawY) * scale,
    14.5,
    color
  );
}

function drawInstagramHandleOnCard(ctx: CanvasRenderingContext2D) {
  ctx.save();

  const color = '#1E293B';
  const centerX = 870;
  const centerY = 1172;
  const iconSize = 26;
  const gap = 10;

  ctx.font = '600 30px "Cairo", sans-serif';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const textWidth = ctx.measureText(INSTAGRAM_HANDLE).width;
  const totalWidth = iconSize + gap + textWidth;
  const startX = centerX - totalWidth / 2;

  // Crisp minimal Instagram camera glyph
  const ix = startX;
  const iy = centerY - iconSize / 2;
  const r = 7;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(ix + r, iy);
  ctx.lineTo(ix + iconSize - r, iy);
  ctx.quadraticCurveTo(ix + iconSize, iy, ix + iconSize, iy + r);
  ctx.lineTo(ix + iconSize, iy + iconSize - r);
  ctx.quadraticCurveTo(ix + iconSize, iy + iconSize, ix + iconSize - r, iy + iconSize);
  ctx.lineTo(ix + r, iy + iconSize);
  ctx.quadraticCurveTo(ix, iy + iconSize, ix, iy + iconSize - r);
  ctx.lineTo(ix, iy + r);
  ctx.quadraticCurveTo(ix, iy, ix + r, iy);
  ctx.closePath();
  ctx.stroke();

  // Inner lens circle
  ctx.beginPath();
  ctx.arc(ix + iconSize / 2, iy + iconSize / 2, iconSize * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  // Top-right viewfinder dot
  ctx.beginPath();
  ctx.arc(ix + iconSize * 0.76, iy + iconSize * 0.24, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Handle text
  ctx.fillText(INSTAGRAM_HANDLE, startX + iconSize + gap, centerY + 1);

  ctx.restore();
}

export interface RenderCardOptions {
  name: string;
  dateStr: string;
  signatureStrokes?: SignatureStroke[];
}

export interface RenderedCardResult {
  dataUrl: string;
  blob: Blob | null;
}

export async function renderRadiologyCard({
  name,
  dateStr,
  signatureStrokes = [],
}: RenderCardOptions): Promise<RenderedCardResult> {
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error('يرجى كتابة الاسم أولاً.');
  }

  const hasCustomSignature = signatureStrokes.some((s) => s.length > 0);
  const templateToUse = hasCustomSignature ? TEMPLATE_NO_SIG_URL : TEMPLATE_URL;

  const [templateImg] = await Promise.all([
    loadTemplateImage(templateToUse),
    ensureCanvasFontsLoaded(),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = TEMPLATE_WIDTH;
  canvas.height = TEMPLATE_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة أداة الرسم المحلية في المتصفح.');
  }

  // 1. Draw the base template
  ctx.drawImage(templateImg, 0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);

  const inkColor = '#FA0505';
  const fontFamily = '"Baloo Bhaijaan 2", "Cairo", sans-serif';

  // 2. Draw user's large executive calligraphic signature if provided
  if (hasCustomSignature) {
    drawCustomSignatureOnCard(ctx, signatureStrokes, inkColor);
  }

  // 3. Draw the replacement Name (replaces "مجتبى كريم")
  ctx.save();
  ctx.translate(904, 784);
  ctx.rotate((-9.5 * Math.PI) / 180);
  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = /[\u0600-\u06FF]/.test(cleanName) ? 'rtl' : 'ltr';

  let nameFontSize = 104;
  const maxNameWidth = 545;
  ctx.font = `600 ${nameFontSize}px ${fontFamily}`;
  const measuredNameWidth = ctx.measureText(cleanName).width;
  if (measuredNameWidth > maxNameWidth) {
    nameFontSize = Math.max(44, Math.floor((nameFontSize * maxNameWidth) / measuredNameWidth));
    ctx.font = `600 ${nameFontSize}px ${fontFamily}`;
  }

  ctx.fillText(cleanName, 0, 0);
  ctx.restore();

  // 4. Draw Today's Date (locked automatically to today's date in YYYY/M/D Eastern Arabic digits)
  ctx.save();
  ctx.translate(924, 952);
  ctx.rotate((-5.2 * Math.PI) / 180);
  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';

  let dateFontSize = 96;
  const maxDateWidth = 490;
  ctx.font = `600 ${dateFontSize}px ${fontFamily}`;
  const measuredDateWidth = ctx.measureText(dateStr).width;
  if (measuredDateWidth > maxDateWidth) {
    dateFontSize = Math.max(48, Math.floor((dateFontSize * maxDateWidth) / measuredDateWidth));
    ctx.font = `600 ${dateFontSize}px ${fontFamily}`;
  }

  ctx.fillText(dateStr, 0, 0);
  ctx.restore();

  // 5. Draw Instagram handle @mojtabakr1.sc cleanly at the bottom of every generated image
  drawInstagramHandleOnCard(ctx);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), 'image/png')
  );

  return { dataUrl, blob };
}
