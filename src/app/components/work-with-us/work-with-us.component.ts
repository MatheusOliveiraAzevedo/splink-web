import { Component, HostBinding, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ContactFormService } from '../../shared/services/contact-form.service';
import { NgxMaskDirective, provideNgxMask } from 'ngx-mask';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { GeneralUtils } from '../../shared/generalutils';
import { RESUME_ACCEPT, RESUME_HELP, validateResumeFile } from '../../shared/model/resume-upload';


@Component({
  selector: 'app-work-with-us',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, NgxMaskDirective, ToastModule],
  providers: [MessageService, provideNgxMask()],
  templateUrl: './work-with-us.component.html',
  styleUrl: './work-with-us.component.scss'
})
export class WorkWithUsComponent implements OnInit {


  constructor(
    private router: Router,
    private fb: FormBuilder,
    private contactForm: ContactFormService,
    private messageService: MessageService
  ) {}

  @HostBinding('class') class = 'd-flex justify-content-center'
  generalUtils = new GeneralUtils();
  textObservation: string = ''
  formWork: FormGroup
  fileDocument: File | null = null;
  readonly resumeAccept = RESUME_ACCEPT;
  readonly resumeHelp = RESUME_HELP;
  fileError = '';
  isValidatingFile = false;
  private fileSelection = 0;
  isLoading: boolean = false
  toastTrigger
  toastLiveExample
  showErrorIAgree: boolean = false

  ngOnInit(): void {
    this.loadForm();
  }

  loadForm() {
    this.formWork = this.fb.group({
      nome: ['', Validators.compose([
        Validators.required
      ])],
      tel: ['', Validators.compose([
        Validators.required
      ])],
      endereco: ['', Validators.compose([
        Validators.required
      ])],
      curriculo: [null, Validators.compose([
        Validators.required
      ])],
      obs: ['', Validators.compose([
      ])],
      iAgree: [false, Validators.requiredTrue],
    })
  }

  showToast(sumary: string, detail: string, severity: string) {
    this.messageService.add({ severity: severity, summary: sumary, detail: detail, key: 'br', life: 3000 });
  }

  async send(): Promise<void> {
    if (this.isLoading || this.isValidatingFile) return;
    this.showErrorIAgree = this.formWork.get('iAgree').invalid;
    if (this.formWork.invalid || !this.fileDocument) {
      this.formWork.markAllAsTouched();
      this.showToast('Verifique os campos', this.fileError || 'Preencha os campos obrigatórios e anexe um currículo válido.', 'warn');
      return;
    }
    const file = this.fileDocument;
    const values = this.formWork.getRawValue();
    this.isLoading = true;
    try {
      // Recheck immediately before encoding, including programmatic selections.
      const validation = await validateResumeFile(file);
      if (validation.valid === false) {
        this.rejectFile(validation.message);
        this.showToast('Arquivo não permitido', validation.message, 'warn');
        return;
      }
      const base64String = await this.readResume(file);
      const response = await this.contactForm.sendFormContact({
        nome: values.nome,
        tel: values.tel,
        endereco: values.endereco,
        curriculo: base64String,
        fileName: file.name,
        fileType: validation.mimeType,
        obs: values.obs,
      });
      if (response?.success === true || response?.status === 'success') {
        this.generalUtils.registrarFormularioEnviado();
        this.showToast('Concluído', 'Enviado com sucesso!', 'success');
      } else {
        this.showToast('Envio não confirmado', 'Não foi possível confirmar o recebimento. Entre em contato com a equipe antes de reenviar.', 'warn');
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'resume-read-error') {
        this.showToast('Erro no arquivo', 'Não foi possível ler o currículo. Selecione o arquivo novamente.', 'error');
      } else {
        this.showToast('Envio não confirmado', 'Não foi possível confirmar o recebimento. Entre em contato com a equipe antes de reenviar.', 'warn');
      }
    } finally {
      this.isLoading = false;
    }
  }

  private readResume(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result !== 'string' || !result.includes(',')) {
          reject(new Error('resume-read-error'));
          return;
        }
        resolve(result.slice(result.indexOf(',') + 1));
      };
      reader.onerror = reader.onabort = () => reject(new Error('resume-read-error'));
      reader.readAsDataURL(file);
    });
  }

  changeStatusAgree() {
    this.showErrorIAgree = !this.formWork.get('iAgree').value
  }

  async onFileSelected(event: Event): Promise<void> {
    if (this.isLoading) return;
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const selection = ++this.fileSelection;
    this.fileDocument = null;
    this.fileError = '';
    this.isValidatingFile = !!file;
    const control = this.formWork.get('curriculo');
    control.setValue(null);
    control.markAsTouched();
    if (!file) return;
    control.markAsPending();
    const validation = await validateResumeFile(file);
    if (selection !== this.fileSelection) return;
    this.isValidatingFile = false;
    if (validation.valid === false) {
      input.value = '';
      this.rejectFile(validation.message);
    } else {
      this.fileDocument = file;
      control.setValue(file);
    }
  }

  private rejectFile(message: string): void {
    this.fileDocument = null;
    this.fileError = message;
    const control = this.formWork.get('curriculo');
    control.setValue(null);
    control.setErrors({ invalidResume: true });
    control.markAsTouched();
  }

  backPage() {
    this.router.navigate(['/home'])
  }

}
