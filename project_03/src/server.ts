import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

type WeatherTheme = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog' | 'night';

interface GeocodeResult {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

interface GeocodeResponse {
  results?: GeocodeResult[];
}

interface OpenMeteoForecast {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  hourly?: {
    time?: string[];
    precipitation_probability?: number[];
    uv_index?: number[];
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
    uv_index_max?: number[];
  };
}

interface WeatherCondition {
  code: number;
  text: string;
  icon: string;
  theme: WeatherTheme;
}

const geocodingUrl = 'https://geocoding-api.open-meteo.com/v1/search';
const forecastUrl = 'https://api.open-meteo.com/v1/forecast';

function mapWeatherCode(code: number, isDay = true): WeatherCondition {
  const night = !isDay;

  if (code === 0) {
    return {
      code,
      text: night ? 'Céu limpo' : 'Céu limpo',
      icon: night ? 'moon' : 'sun',
      theme: night ? 'night' : 'clear',
    };
  }

  if ([1, 2].includes(code)) {
    return {
      code,
      text: 'Parcialmente nublado',
      icon: night ? 'cloud-moon' : 'cloud-sun',
      theme: night ? 'night' : 'cloudy',
    };
  }

  if (code === 3) {
    return { code, text: 'Nublado', icon: 'cloud', theme: night ? 'night' : 'cloudy' };
  }

  if ([45, 48].includes(code)) {
    return { code, text: 'Neblina', icon: 'fog', theme: 'fog' };
  }

  if ([51, 53, 55, 56, 57].includes(code)) {
    return { code, text: 'Garoa', icon: 'drizzle', theme: 'rain' };
  }

  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { code, text: 'Chuva', icon: 'rain', theme: 'rain' };
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { code, text: 'Neve', icon: 'snow', theme: 'snow' };
  }

  if ([95, 96, 99].includes(code)) {
    return { code, text: 'Tempestade', icon: 'storm', theme: 'storm' };
  }

  return { code, text: 'Condição variável', icon: 'cloud', theme: night ? 'night' : 'cloudy' };
}

function createUrl(baseUrl: string, params: Record<string, string | number>) {
  const url = new URL(baseUrl);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  return url;
}

function findCurrentHourIndex(times: string[] | undefined, currentTime: string | undefined) {
  if (!times?.length || !currentTime) {
    return 0;
  }

  const exactIndex = times.indexOf(currentTime);
  if (exactIndex >= 0) {
    return exactIndex;
  }

  const currentDate = new Date(currentTime).getTime();
  if (!Number.isFinite(currentDate)) {
    return 0;
  }

  return times.reduce((closestIndex, time, index) => {
    const closestDistance = Math.abs(new Date(times[closestIndex] ?? '').getTime() - currentDate);
    const distance = Math.abs(new Date(time).getTime() - currentDate);
    return distance < closestDistance ? index : closestIndex;
  }, 0);
}

function asNumber(value: number | undefined, fallback = 0) {
  return Number.isFinite(value) ? Number(value) : fallback;
}

function numberAt(values: number[] | undefined, index: number, fallback = 0) {
  const value = values?.[index];
  return asNumber(value, fallback);
}

app.get('/weather', async (req, res) => {
  const city = String(req.query['city'] ?? '').trim();

  if (city.length < 2) {
    res.status(400).json({ message: 'Informe uma cidade válida.' });
    return;
  }

  try {
    const geocodeResponse = await fetch(
      createUrl(geocodingUrl, {
        name: city,
        count: 1,
        language: 'pt',
        format: 'json',
      }),
    );

    if (!geocodeResponse.ok) {
      res.status(502).json({ message: 'Falha ao consultar a geocodificação.' });
      return;
    }

    const geocodeData = (await geocodeResponse.json()) as GeocodeResponse;
    const location = geocodeData.results?.[0];

    if (!location) {
      res.status(404).json({ message: 'Cidade não encontrada.' });
      return;
    }

    const weatherResponse = await fetch(
      createUrl(forecastUrl, {
        latitude: location.latitude,
        longitude: location.longitude,
        current:
          'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
        hourly: 'precipitation_probability,uv_index',
        daily:
          'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max',
        forecast_days: 7,
        timezone: 'auto',
      }),
    );

    if (!weatherResponse.ok) {
      res.status(502).json({ message: 'Falha ao consultar a previsão do tempo.' });
      return;
    }

    const weatherData = (await weatherResponse.json()) as OpenMeteoForecast;
    const current = weatherData.current;
    const daily = weatherData.daily;

    if (!current || !daily?.time?.length) {
      res.status(502).json({ message: 'A previsão retornou dados incompletos.' });
      return;
    }

    const currentHourIndex = findCurrentHourIndex(weatherData.hourly?.time, current.time);
    const isDay = current.is_day !== 0;
    const currentCode = asNumber(current.weather_code);

    res.json({
      city: {
        name: location.name,
        country: location.country,
        admin1: location.admin1,
        latitude: location.latitude,
        longitude: location.longitude,
        timezone: location.timezone ?? 'auto',
      },
      current: {
        time: current.time,
        temperature: asNumber(current.temperature_2m),
        apparentTemperature: asNumber(current.apparent_temperature),
        humidity: asNumber(current.relative_humidity_2m),
        windSpeed: asNumber(current.wind_speed_10m),
        uvIndex: numberAt(weatherData.hourly?.uv_index, currentHourIndex, numberAt(daily.uv_index_max, 0)),
        precipitationProbability: numberAt(
          weatherData.hourly?.precipitation_probability,
          currentHourIndex,
          numberAt(daily.precipitation_probability_max, 0),
        ),
        condition: mapWeatherCode(currentCode, isDay),
        isDay,
      },
      daily: daily.time.map((date, index) => {
        const code = numberAt(daily.weather_code, index);

        return {
          date,
          minTemperature: numberAt(daily.temperature_2m_min, index),
          maxTemperature: numberAt(daily.temperature_2m_max, index),
          precipitationProbability: numberAt(daily.precipitation_probability_max, index),
          uvIndexMax: numberAt(daily.uv_index_max, index),
          condition: mapWeatherCode(code, true),
        };
      }),
    });
  } catch {
    res.status(502).json({ message: 'Não foi possível integrar com a Open-Meteo.' });
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
