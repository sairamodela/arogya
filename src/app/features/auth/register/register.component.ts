import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { LogoComponent } from '../../../shared/components/logo/logo.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, LogoComponent, IconComponent],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss']
})
export class RegisterComponent {
  private auth = inject(AuthService);
  protected readonly authService = this.auth;
  private router = inject(Router);

  firstName = '';
  lastName = '';
  email = '';
  password = '';
  error = '';
  confirmPending = false;
  busy = signal(false);

  async submit() {
    this.error = '';
    if (!this.firstName.trim()) { this.error = 'Please enter your first name.'; return; }
    if (!this.email) { this.error = 'Please enter your email.'; return; }
    if (this.password.length < 6) { this.error = 'Password must be at least 6 characters.'; return; }
    this.busy.set(true);
    try {
      await this.auth.register(this.firstName.trim(), this.lastName.trim(), this.email, this.password);
      // Log out after registration so user must login again
      await this.auth.logout(true);
      this.router.navigate(['/login']);
    } catch (e: any) {
      if (e.message === '__confirm__') {
        this.confirmPending = true;
      } else {
        this.error = e.message ?? 'Registration failed.';
      }
    } finally {
      this.busy.set(false);
    }
  }
}
