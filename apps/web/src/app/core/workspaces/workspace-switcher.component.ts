import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { WorkspaceType } from '@balance/shared';
import { firstValueFrom } from 'rxjs';
import { readApiErrorMessage } from '../api/api';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { ModalComponent } from '../../shared/ui/modal/modal.component';
import { Workspace } from './workspace.models';
import { WorkspaceStore } from './workspace.store';

@Component({
  selector: 'balance-workspace-switcher',
  imports: [ReactiveFormsModule, BadgeComponent, ButtonComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './workspace-switcher.component.html',
})
export class WorkspaceSwitcherComponent {
  private readonly store = inject(WorkspaceStore);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly fb = inject(FormBuilder);

  protected readonly workspaces = this.store.workspaces;
  protected readonly activeWorkspace = this.store.activeWorkspace;
  protected readonly menuOpen = signal(false);
  protected readonly createOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly sharedType = WorkspaceType.SHARED;

  protected readonly createForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    color: ['#0f766e', Validators.required],
  });

  protected readonly activeLabel = computed(() => this.activeWorkspace()?.name ?? 'Spazio di lavoro');

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.menuOpen()) {
      return;
    }
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.menuOpen.set(false);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((value) => !value);
  }

  protected selectWorkspace(workspace: Workspace): void {
    this.store.setActiveWorkspace(workspace.id);
    this.menuOpen.set(false);
  }

  protected openCreateModal(): void {
    this.menuOpen.set(false);
    this.createError.set(null);
    this.createForm.reset({ name: '', color: '#0f766e' });
    this.createOpen.set(true);
  }

  protected closeCreateModal(): void {
    this.createOpen.set(false);
  }

  protected typeLabel(workspace: Workspace): string {
    return workspace.type === WorkspaceType.SHARED ? 'Condiviso' : 'Personale';
  }

  protected async submitCreate(): Promise<void> {
    this.createForm.markAllAsTouched();
    if (this.createForm.invalid || this.creating()) {
      return;
    }

    this.creating.set(true);
    this.createError.set(null);
    try {
      await firstValueFrom(
        this.store.createSharedWorkspace({
          name: this.createForm.controls.name.value.trim(),
          color: this.createForm.controls.color.value,
        }),
      );
      this.createOpen.set(false);
    } catch (error) {
      this.createError.set(
        readApiErrorMessage(error, 'Non è stato possibile creare lo spazio condiviso.'),
      );
    } finally {
      this.creating.set(false);
    }
  }
}
