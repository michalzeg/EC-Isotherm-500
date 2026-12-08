You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain
- Always use braces for `if`/`else` statements and loop bodies. Put the opening brace, body, and closing brace on separate lines.
- Declare exactly one variable per `const` or `let` statement; never use comma-separated variable declarations.
- Keep function and method parameters on one line when there are up to 5 of them. Prettier uses `printWidth: 160` to allow this; if a signature still exceeds 160 characters, shorten it with a named type (e.g. `type ProgressReporter = ...`) instead of splitting the parameters. Do not put trailing `//` comments after parameters (they force a line break); document parameters with JSDoc `@param` instead.

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

### Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- NEVER use inline templates (`template:`). Every component MUST use a separate `.html` file via `templateUrl`, regardless of component size
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- The arrow function passed to `computed()` or `linkedSignal()` MUST be a single expression without braces: no block body `{ ... }` and no returned object literal `({ ... })`.
  - When the derivation needs statements, conditions or an object, move it into a pure, exported function in a `computed.ts` file next to the component or service, import it as `import * as derive from './computed';` and call it: `readonly label = computed(() => derive.label(this.status(), this.isEditing()));`.
  - Functions in `computed.ts` take plain values (never signals) and MUST be covered by unit tests in `test/computed.spec.ts` in the same folder.
  - A `computed.ts` MUST NOT import from another `computed.ts`. When a function is needed in more than one place, move it (with its tests) to its own file in `src/app/shared` (and its tests to `src/app/shared/test`) and import it from there in every place that uses it.
  - Each file in `src/app/shared` holds exactly one exported function (plus any types that belong only to it), named after the function in kebab-case: `formatDuration` lives in `src/app/shared/format-duration.ts` and is tested in `src/app/shared/test/format-duration.spec.ts`. Do not add barrel files; import each function from its own file.
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection

## Optimus UI

- Prefer Optimus UI components for application interface elements where they fit the task.
- Consult the Optimus UI documentation before implementing or changing UI components: https://optimus.openng.org/llms
- Follow the installed Optimus UI version and its documented setup, theming, accessibility, and component APIs.

## Tests

- Put every `*.spec.ts` file in a `test` folder inside the folder of the file it tests, never next to the source file. For example, the tests for `src/app/services/storage.ts` go in `src/app/services/test/storage.spec.ts`.
- Name the spec after the file it tests (`<name>.spec.ts`) and import the code under test with a relative path from the `test` folder (e.g. `import { CalculationStorage } from '../storage';`).
- Test helpers such as `*.mock.ts` stay next to the source they mock.

## Validation

- Run tests after every change.
