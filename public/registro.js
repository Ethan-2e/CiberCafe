import { apiFetch } from './api-client.js';

document.getElementById('form-registro').addEventListener('submit', async (e) => {
  e.preventDefault();

  const inputNombre = document.getElementById('input-nombre');
  const inputEmail = document.getElementById('input-email');
  const inputPassword = document.getElementById('input-password');
  const inputConfirmar = document.getElementById('input-confirmar');
  const errorNombre = document.getElementById('error-nombre');
  const errorEmail = document.getElementById('error-email');
  const errorPassword = document.getElementById('error-password');
  const errorConfirmar = document.getElementById('error-confirmar');
  const boton = e.target.querySelector('button[type="submit"]');

  inputNombre.classList.remove('input-error');
  inputEmail.classList.remove('input-error');
  inputPassword.classList.remove('input-error');
  inputConfirmar.classList.remove('input-error');
  errorNombre.style.display = 'none';
  errorEmail.style.display = 'none';
  errorPassword.style.display = 'none';
  errorConfirmar.style.display = 'none';

  let esValido = true;
  const nombreValor = inputNombre.value.trim();
  const emailValor = inputEmail.value.trim().toLowerCase();
  const passwordValor = inputPassword.value.trim();
  const confirmarValor = inputConfirmar.value.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (nombreValor.length < 2 || nombreValor.length > 60) {
    inputNombre.classList.add('input-error');
    errorNombre.style.display = 'block';
    esValido = false;
  }

  if (!emailRegex.test(emailValor)) {
    inputEmail.classList.add('input-error');
    errorEmail.style.display = 'block';
    esValido = false;
  }

  if (passwordValor.length < 8 || passwordValor.length > 16) {
    inputPassword.classList.add('input-error');
    errorPassword.style.display = 'block';
    esValido = false;
  }

  if (confirmarValor !== passwordValor) {
    inputConfirmar.classList.add('input-error');
    errorConfirmar.style.display = 'block';
    esValido = false;
  }

  if (!esValido) return;

  try {
    boton.disabled = true;
    boton.textContent = 'Creando cuenta...';

    await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nombre: nombreValor, email: emailValor, password: passwordValor })
    });

    window.location.href = 'login.html';
  } catch (error) {
    inputEmail.classList.add('input-error');
    errorEmail.style.display = 'block';
    errorEmail.innerText = error.message || 'No se pudo crear la cuenta.';
  } finally {
    boton.disabled = false;
    boton.textContent = 'Crear cuenta';
  }
});
