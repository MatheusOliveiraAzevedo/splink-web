import { RESUME_MAX_BYTES, validateResumeFile } from './resume-upload';

const pdf = '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF';
const documentXml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>';

function wordPackage(names = ['[Content_Types].xml', 'word/document.xml']): Uint8Array {
  const encoder = new TextEncoder();
  const local: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const name of names) {
    const filename = encoder.encode(name);
    const data = encoder.encode(name === 'word/document.xml' ? documentXml : '<Types/>');
    const header = new Uint8Array(30 + filename.length + data.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, filename.length, true);
    header.set(filename, 30);
    header.set(data, 30 + filename.length);
    const central = new Uint8Array(46 + filename.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, filename.length, true);
    centralView.setUint32(42, offset, true);
    central.set(filename, 46);
    local.push(header);
    directory.push(central);
    offset += header.length;
  }
  const directorySize = directory.reduce((total, part) => total + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, names.length, true);
  endView.setUint16(10, names.length, true);
  endView.setUint32(12, directorySize, true);
  endView.setUint32(16, offset, true);
  const result = new Uint8Array(offset + directorySize + end.length);
  let position = 0;
  for (const part of [...local, ...directory, end]) { result.set(part, position); position += part.length; }
  return result;
}

describe('Resume upload policy', () => {
  it('accepts PDF with either a known MIME or no MIME supplied by the device', async () => {
    for (const type of ['application/pdf', '', 'application/octet-stream']) {
      expect(await validateResumeFile(new File([pdf], 'Currículo.PDF', { type }))).toEqual({ valid: true, mimeType: 'application/pdf' });
    }
  });

  it('accepts exactly 5 MB and rejects larger files before reading their contents', async () => {
    const parts = ['%PDF-', new Uint8Array(RESUME_MAX_BYTES - 10), '%%EOF'];
    const maximum = new File(parts, 'cv.pdf', { type: 'application/pdf' });
    expect(maximum.size).toBe(RESUME_MAX_BYTES);
    expect((await validateResumeFile(maximum)).valid).toBeTrue();
    const tooLarge = new File([...parts, 'x'], 'cv.pdf');
    const read = spyOn(tooLarge, 'slice');
    expect(await validateResumeFile(tooLarge)).toEqual(jasmine.objectContaining({ valid: false, message: jasmine.stringMatching('5 MB') }));
    expect(read).not.toHaveBeenCalled();
  });

  it('rejects empty files, unsupported extensions and misleading MIME types', async () => {
    const files = [new File([], 'cv.pdf'), new File([pdf], 'cv.exe'), new File([pdf], 'cv.pdf.exe'), new File([pdf], 'cv.docm'), new File([pdf], 'cv.pdf', { type: 'text/html' })];
    for (const file of files) expect((await validateResumeFile(file)).valid).toBeFalse();
  });

  it('rejects executables renamed as PDF and incomplete PDF data', async () => {
    for (const content of ['MZ executable', '%PDF-1.7 without an end marker']) {
      expect((await validateResumeFile(new File([content], 'cv.pdf', { type: 'application/pdf' }))).valid).toBeFalse();
    }
  });

  it('identifies a Word stream in a legacy DOC container', async () => {
    const signature = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const name = new Uint8Array(Array.from('WordDocument', character => [character.charCodeAt(0), 0]).flat());
    expect(await validateResumeFile(new File([signature, new Uint8Array(504), name], 'cv.doc'))).toEqual({ valid: true, mimeType: 'application/msword' });
    expect((await validateResumeFile(new File([signature, 'Workbook'], 'cv.doc'))).valid).toBeFalse();
  });

  it('accepts DOCX packages with the expected Word entries', async () => {
    expect(await validateResumeFile(new File([wordPackage()], 'cv.docx', { type: 'application/zip' }))).toEqual({ valid: true, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  });

  it('rejects renamed, malformed, duplicate-entry and macro-containing ZIP packages', async () => {
    const packages = [
      new TextEncoder().encode('PK fake word/document.xml'),
      wordPackage().slice(0, -5),
      wordPackage(['[Content_Types].xml', 'xl/workbook.xml']),
      wordPackage(['[Content_Types].xml', 'word/document.xml', 'word/document.xml']),
      wordPackage(['[Content_Types].xml', 'word/document.xml', 'word/vbaProject.bin']),
      wordPackage(['[Content_Types].xml', 'word/document.xml', '../escape']),
    ];
    for (const data of packages) expect((await validateResumeFile(new File([data], 'cv.docx'))).valid).toBeFalse();
  });

  it('reports read failures without accepting the file', async () => {
    const file = new File([pdf], 'cv.pdf');
    spyOn(file, 'slice').and.throwError('unavailable');
    expect(await validateResumeFile(file)).toEqual({ valid: false, message: 'Não foi possível ler o currículo. Selecione o arquivo novamente.' });
  });
});
