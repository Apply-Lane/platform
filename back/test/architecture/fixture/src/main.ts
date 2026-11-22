// La raíz (`src/*.ts`) también entra a los módulos por su interfaz.
import { AccountService } from './account/index.js';
import { CvService } from './cv/cv.service.js';

export const roots = [AccountService, CvService];
