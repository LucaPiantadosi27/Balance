import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../../core/api/api';
import { AuthService } from '../../core/auth/auth.service';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CardComponent } from '../../shared/ui/card/card.component';
import { AuthLayoutComponent } from './auth-layout.component';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'balance-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthLayoutComponent,
    CardComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected fieldError(name: 'name' | 'email' | 'password' | 'confirmPassword'): string | null {
    const control = this.form.controls[name];
    if (!control.touched || control.valid) {
      return null;
    }
    if (name === 'name') {
      return 'Inserisci il tuo nome.';
    }
    if (name === 'email') {
      return control.hasError('required') ? 'Inserisci la tua email.' : 'Inserisci un indirizzo email valido.';
    }
    if (name === 'password') {
      return control.hasError('required')
        ? 'Inserisci una password.'
        : 'La password deve contenere almeno 8 caratteri.';
    }
    return 'Conferma la password.';
  }

  protected confirmMismatch(): boolean {
    return this.form.controls.confirmPassword.touched && this.form.hasError('mismatch');
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    this.formError.set(null);
    if (this.form.invalid || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    try {
      const { name, email, password } = this.form.getRawValue();
      await firstValueFrom(this.auth.register({ name, email, password }));
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
      await this.router.navigateByUrl(returnUrl);
    } catch (error) {
      this.formError.set(readApiErrorMessage(error, 'Non è stato possibile completare la registrazione.'));
    } finally {
      this.submitting.set(false);
    }
  }
}
