import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { appConfig } from '../app.config';
import { App } from '../app';

class WorkerStub {
  postMessage = vi.fn();
  terminate = vi.fn();
  addEventListener = vi.fn();
}

describe('App', () => {
  it('creates the root application component', () => {
    vi.stubGlobal('Worker', WorkerStub);
    TestBed.configureTestingModule({ imports: [App], providers: appConfig.providers });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-canvas')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-simulation-controls')).toBeTruthy();
  });
});
