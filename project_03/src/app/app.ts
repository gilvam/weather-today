import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	inject,
	signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ForecastRow } from './_models/forecast-row.model';
import { WeatherReportDto } from './services/http/weather/models/weather-report.dto';
import { HttpWeatherService } from './services/http/weather/http-weather.service';

const iconGlyphs: Record<string, string> = {
	sun: '☀',
	moon: '☾',
	'cloud-sun': '☼',
	'cloud-moon': '☁',
	cloud: '☁',
	fog: '≋',
	drizzle: '〃',
	rain: '☔',
	snow: '❄',
	storm: '⚡',
	thermometer: '°',
	humidity: '%',
	wind: '≋',
	uv: 'UV',
};

@Component({
	selector: 'app-root',
	imports: [ReactiveFormsModule],
	templateUrl: './app.html',
	styleUrl: './app.css',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
	private readonly destroyRef = inject(DestroyRef);
	private readonly weatherService = inject(HttpWeatherService);
	private readonly timeFormatter = new Intl.DateTimeFormat('pt-BR', {
		hour: '2-digit',
		minute: '2-digit',
	});
	private readonly weekdayFormatter = new Intl.DateTimeFormat('pt-BR', {
		weekday: 'short',
	});

	protected readonly form = new FormGroup({
		city: new FormControl('Sao Paulo', {
			nonNullable: true,
			validators: [Validators.required, Validators.minLength(2)],
		}),
	});
	protected readonly weather = signal<WeatherReportDto | null>(null);
	protected readonly loading = signal(false);
	protected readonly error = signal<string | null>(null);

	protected readonly themeClass = computed(() => {
		const theme = this.weather()?.current.condition.theme ?? 'clear';
		return `weather-shell theme-${theme}`;
	});

	protected readonly locationLabel = computed(() => {
		const city = this.weather()?.city;
		if (!city) {
			return 'Painel de clima';
		}

		return [city.name, city.admin1, city.country].filter(Boolean).join(', ');
	});

	protected readonly updatedAt = computed(() => {
		const report = this.weather();
		if (!report) {
			return '';
		}

		const time = new Date(report.current.time);
		return Number.isNaN(time.getTime()) ? report.current.time : this.timeFormatter.format(time);
	});

	protected readonly metrics = computed(() => {
		const current = this.weather()?.current;
		if (!current) {
			return [];
		}

		return [
			{
				label: 'Sensação',
				value: `${Math.round(current.apparentTemperature)}°`,
				icon: 'thermometer',
			},
			{ label: 'Umidade', value: `${Math.round(current.humidity)}%`, icon: 'humidity' },
			{
				label: 'Chuva',
				value: `${Math.round(current.precipitationProbability)}%`,
				icon: 'rain',
			},
			{ label: 'Vento', value: `${Math.round(current.windSpeed)} km/h`, icon: 'wind' },
			{ label: 'UV', value: this.formatUvIndex(current.uvIndex), icon: 'uv' },
		];
	});

	protected readonly forecastRows = computed<ForecastRow[]>(() => {
		const days = this.weather()?.daily ?? [];
		if (!days.length) {
			return [];
		}

		const lowest = Math.min(...days.map((day) => day.minTemperature));
		const highest = Math.max(...days.map((day) => day.maxTemperature));
		const spread = Math.max(highest - lowest, 1);

		return days.map((day) => ({
			...day,
			weekday: this.weekdayFormatter.format(new Date(`${day.date}T12:00:00`)),
			rangeStart: ((day.minTemperature - lowest) / spread) * 100,
			rangeWidth: Math.max(((day.maxTemperature - day.minTemperature) / spread) * 100, 8),
		}));
	});

	protected search() {
		if (this.form.invalid) {
			this.error.set('Digite pelo menos 2 caracteres para buscar uma cidade.');
			return;
		}

		const city = this.form.controls.city.value.trim();
		this.loading.set(true);
		this.error.set(null);

		this.weatherService
			.get(city)
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.loading.set(false)),
			)
			.subscribe({
				next: (report) => this.weather.set(report),
				error: (error: unknown) => this.error.set(this.resolveErrorMessage(error)),
			});
	}

	protected iconFor(icon: string) {
		return iconGlyphs[icon] ?? '☁';
	}

	protected metricIcon(icon: string) {
		return iconGlyphs[icon] ?? iconGlyphs['rain'];
	}

	protected round(value: number) {
		return Math.round(value);
	}

	private formatUvIndex(value: number) {
		const rounded = Math.round(value);
		if (rounded <= 2) {
			return `${rounded} baixo`;
		}

		if (rounded <= 5) {
			return `${rounded} moderado`;
		}

		if (rounded <= 7) {
			return `${rounded} alto`;
		}

		return `${rounded} extremo`;
	}

	private resolveErrorMessage(error: unknown) {
		if (error instanceof HttpErrorResponse) {
			const body = error.error as { message?: string } | null;
			return body?.message ?? 'Não foi possível consultar o clima agora.';
		}

		return 'Não foi possível consultar o clima agora.';
	}
}
