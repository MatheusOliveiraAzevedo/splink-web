import { FormBuilder } from '@angular/forms';
import { WorkWithUsComponent } from './work-with-us.component';
import { RESUME_MAX_BYTES } from '../../shared/model/resume-upload';

const pdf = '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF';

describe('WorkWithUsComponent validated submission', () => {
  let component: WorkWithUsComponent;
  let send: jasmine.Spy;
  let toast: jasmine.Spy;
  let encode: jasmine.Spy;
  const choose = (file?: File) => {
    const input = { files: file ? [file] : [], value: file?.name ?? '' };
    return { input, ready: component.onFileSelected({ target: input } as unknown as Event) };
  };

  beforeEach(async () => {
    send = jasmine.createSpy('sendFormContact').and.returnValue(Promise.resolve({ success: true }));
    toast = jasmine.createSpy('add');
    component = new WorkWithUsComponent({} as any, new FormBuilder(), { sendFormContact: send } as any, { add: toast } as any);
    component.ngOnInit();
    component.formWork.patchValue({ nome: 'Teste', tel: '51999990000', endereco: 'Endereço de teste', iAgree: true });
    await choose(new File([pdf], 'cv.pdf', { type: 'application/pdf' })).ready;
    spyOn(component.generalUtils, 'registrarFormularioEnviado');
    encode = spyOn(FileReader.prototype, 'readAsDataURL').and.callFake(function(this: FileReader) {
      Object.defineProperty(this, 'result', { value: 'data:application/pdf;base64,' + btoa(pdf) });
      this.onload!(new ProgressEvent('load') as ProgressEvent<FileReader>);
    });
  });

  it('sends one confirmed submission with the existing API fields and canonical MIME', async () => {
    const pending = component.send();
    await component.send();
    await pending;
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ nome: 'Teste', tel: '51999990000', endereco: 'Endereço de teste', curriculo: btoa(pdf), fileName: 'cv.pdf', fileType: 'application/pdf', obs: '' });
    expect(component.generalUtils.registrarFormularioEnviado).toHaveBeenCalledTimes(1);
    expect(component.isLoading).toBeFalse();
  });

  for (const response of [{ success: false }, {}, { status: 'error' }]) {
    it(`does not track an unconfirmed response ${JSON.stringify(response)}`, async () => {
      send.and.returnValue(Promise.resolve(response));
      await component.send();
      expect(component.generalUtils.registrarFormularioEnviado).not.toHaveBeenCalled();
      expect(toast).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'warn' }));
    });
  }

  it('does not count HTTP 200 parsing errors as successful submissions', async () => {
    send.and.callFake(() => Promise.reject({ status: 200 }));
    await component.send();
    expect(component.generalUtils.registrarFormularioEnviado).not.toHaveBeenCalled();
    expect(component.isLoading).toBeFalse();
  });

  it('clears a previously valid attachment when an invalid file is selected', async () => {
    const selection = choose(new File(['MZ'], 'cv.exe'));
    await selection.ready;
    expect(component.fileDocument).toBeNull();
    expect(selection.input.value).toBe('');
    expect(component.formWork.get('curriculo')!.hasError('invalidResume')).toBeTrue();
    expect(component.fileError).toContain('PDF, DOC ou DOCX');
    expect(component.formWork.get('nome')!.value).toBe('Teste');
    await component.send();
    expect(send).not.toHaveBeenCalled();
    expect(encode).not.toHaveBeenCalled();
    await choose(new File([pdf], 'corrected.pdf')).ready;
    expect(component.fileError).toBe('');
    expect(component.formWork.valid).toBeTrue();
  });

  it('rejects oversized files before encoding or contacting the API', async () => {
    await choose(new File([new Uint8Array(RESUME_MAX_BYTES + 1)], 'cv.pdf')).ready;
    await component.send();
    expect(component.fileError).toContain('5 MB');
    expect(encode).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('rechecks programmatically assigned attachments at submission time', async () => {
    const renamed = new File(['MZ executable'], 'cv.pdf', { type: 'application/pdf' });
    component.fileDocument = renamed;
    component.formWork.get('curriculo')!.setValue(renamed);
    await component.send();
    expect(send).not.toHaveBeenCalled();
    expect(encode).not.toHaveBeenCalled();
    expect(component.fileDocument).toBeNull();
    expect(component.isLoading).toBeFalse();
    expect(component.fileError).toContain('conteúdo');
  });

  for (const replacement of ['valid', 'invalid', 'empty'] as const) {
    it(`ignores an older validation after a ${replacement} replacement`, async () => {
      const slow = new File([pdf], 'slow.pdf');
      const originalSlice = slow.slice.bind(slow);
      let release!: (data: ArrayBuffer) => void;
      const pendingHeader = new Promise<ArrayBuffer>(resolve => { release = resolve; });
      spyOn(slow, 'slice').and.callFake((start, end) => start === 0 && end === 8
        ? { arrayBuffer: () => pendingHeader } as Blob
        : originalSlice(start, end));
      const first = choose(slow);
      expect(component.isValidatingFile).toBeTrue();
      await component.send();
      expect(send).not.toHaveBeenCalled();
      const next = replacement === 'valid' ? new File([pdf], 'current.pdf') : replacement === 'invalid' ? new File(['MZ'], 'bad.exe') : undefined;
      await choose(next).ready;
      release(new TextEncoder().encode(pdf.slice(0, 8)).buffer);
      await first.ready;
      expect(component.isValidatingFile).toBeFalse();
      expect(component.fileDocument).toBe(replacement === 'valid' ? next! : null);
      expect(component.formWork.get('curriculo')!.valid).toBe(replacement === 'valid');
    });
  }

  it('handles file reading errors without sending and unlocks the form', async () => {
    encode.and.callFake(function(this: FileReader) { this.onerror!(new ProgressEvent('error') as ProgressEvent<FileReader>); });
    await component.send();
    expect(send).not.toHaveBeenCalled();
    expect(component.isLoading).toBeFalse();
    expect(toast).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', summary: 'Erro no arquivo' }));
  });
});
