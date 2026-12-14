/** Browser-side format checks. The receiving API must enforce its own upload policy. */
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
export const RESUME_ACCEPT = '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const RESUME_HELP = 'Formatos aceitos: PDF, DOC ou DOCX. Tamanho máximo: 5 MB.';

type ResumeFormat = 'pdf' | 'doc' | 'docx';
export type ResumeValidation = { valid: true; mimeType: string } | { valid: false; message: string };
const mimeTypes: Record<ResumeFormat, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const invalidContent: ResumeValidation = { valid: false, message: 'O conteúdo do arquivo não corresponde ao formato informado ou está danificado. Exporte seu currículo novamente como PDF, DOC ou DOCX.' };

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function containsWordStream(bytes: Uint8Array): boolean {
  const name = Array.from('WordDocument', character => [character.charCodeAt(0), 0]).flat();
  return bytes.some((_, index) => name.every((byte, offset) => bytes[index + offset] === byte));
}

/** Inspect the ZIP directory without decompressing user-controlled data. */
function isWordPackage(bytes: Uint8Array): boolean {
  if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || bytes.length < 22) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50 && offset + 22 + view.getUint16(offset + 20, true) === bytes.length) {
      end = offset;
      break;
    }
  }
  if (end < 0 || view.getUint16(end + 4, true) !== 0 || view.getUint16(end + 6, true) !== 0) return false;
  const count = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  if (!count || count > 2048 || view.getUint16(end + 8, true) !== count || directoryOffset + directorySize !== end) return false;
  const names = new Set<string>();
  const decoder = new TextDecoder();
  let offset = directoryOffset;
  for (let entry = 0; entry < count; entry++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) return false;
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const next = offset + 46 + nameLength + extraLength + commentLength;
    const localOffset = view.getUint32(offset + 42, true);
    if ((flags & 1) || ![0, 8].includes(method) || next > end || localOffset + 30 > directoryOffset) return false;
    if (view.getUint32(localOffset, true) !== 0x04034b50) return false;
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (!name || names.has(name) || /[\\\u0000]/.test(name) || name.startsWith('/') || name.split('/').includes('..') || /vbaProject\.bin$/i.test(name)) return false;
    names.add(name);
    offset = next;
  }
  return offset === end && names.has('[Content_Types].xml') && names.has('word/document.xml');
}

export async function validateResumeFile(file: File): Promise<ResumeValidation> {
  if (!file || file.size === 0) return { valid: false, message: 'O arquivo está vazio. Selecione um currículo válido.' };
  if (file.size > RESUME_MAX_BYTES) return { valid: false, message: 'O currículo deve ter no máximo 5 MB. Reduza o arquivo e tente novamente.' };
  const extension = file.name.match(/\.([^.]+)$/)?.[1]?.toLowerCase() as ResumeFormat;
  if (!Object.hasOwn(mimeTypes, extension) || /[\\/:\u0000-\u001f]/.test(file.name)) {
    return { valid: false, message: 'Selecione um currículo em PDF, DOC ou DOCX.' };
  }
  const declaredType = file.type.toLowerCase();
  const allowedTypes = ['', 'application/octet-stream', mimeTypes[extension]];
  if (extension === 'docx') allowedTypes.push('application/zip');
  if (extension === 'doc') allowedTypes.push('application/cdfv2', 'application/x-ole-storage');
  if (!allowedTypes.includes(declaredType)) return invalidContent;
  try {
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (extension === 'pdf') {
      if (!startsWith(header, [0x25, 0x50, 0x44, 0x46, 0x2d])) return invalidContent;
      const tail = new TextDecoder().decode(await file.slice(Math.max(0, file.size - 16384)).arrayBuffer());
      if (!tail.includes('%%EOF')) return invalidContent;
    } else if (extension === 'doc') {
      if (!startsWith(header, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return invalidContent;
      if (!containsWordStream(new Uint8Array(await file.arrayBuffer()))) return invalidContent;
    } else if (!isWordPackage(new Uint8Array(await file.arrayBuffer()))) return invalidContent;
    return { valid: true, mimeType: mimeTypes[extension] };
  } catch {
    return { valid: false, message: 'Não foi possível ler o currículo. Selecione o arquivo novamente.' };
  }
}
