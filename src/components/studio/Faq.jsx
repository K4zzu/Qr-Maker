import Disclosure from '../Disclosure.jsx';
import Scramble from '../Scramble.jsx';

const QUESTIONS = [
  [
    '¿El código caduca?',
    'No. El enlace queda escrito dentro del propio código, sin servidor ni redirección de por medio, así que funciona mientras exista el destino.',
  ],
  [
    '¿Puedo cambiar el enlace después de imprimir?',
    'No. Al no haber intermediario, el destino es fijo. Revisa el enlace y prueba el código antes de mandarlo a imprimir.',
  ],
  [
    '¿Cómo sé que se va a poder escanear?',
    'Cada cambio se comprueba con un lector de QR dentro de la página y te avisa si cuesta leerlo. Aun así, prueba siempre el resultado impreso con dos teléfonos distintos.',
  ],
  [
    '¿Qué imágenes funcionan mejor?',
    'Las que tienen un sujeto central claro y buen contraste. Si el aviso dice que cuesta leerlo, sube la protección de escaneo o baja la opacidad de la imagen.',
  ],
  ['¿Mi imagen se sube a algún lado?', 'No. Se procesa por completo en tu navegador y nunca sale de tu dispositivo.'],
];

export default function Faq() {
  return (
    <section className="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">
        Preguntas <Scramble text="frecuentes" auto />
      </h2>
      {QUESTIONS.map(([q, a]) => (
        <Disclosure key={q} summary={q}>
          <p>{a}</p>
        </Disclosure>
      ))}
    </section>
  );
}
