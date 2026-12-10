import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { LoginComponent } from './pages/login/login.component';
import { RegisterComponent } from './pages/register/register.component';
import { PendingComponent } from './pages/pending/pending.component';
import { ServicesComponent } from './pages/services/services.component';
import { ContactComponent } from './pages/contact/contact.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { UpiPayComponent } from './pages/upi-pay/upi-pay.component';
import { UpiCheckoutComponent } from './pages/upi-checkout/upi-checkout.component';
import { ViewInvoiceComponent } from './pages/view-invoice/view-invoice.component';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'pending', component: PendingComponent },
  { path: 'services', component: ServicesComponent },
  { path: 'contact', component: ContactComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'upi-pay', component: UpiPayComponent },
  { path: 'upi-checkout', component: UpiCheckoutComponent },
  { path: 'invoice/:id', component: ViewInvoiceComponent },
  { path: '**', redirectTo: '' },
];
