import React, { useEffect, useState } from 'react';
import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import api from './api';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { createTheme, ThemeProvider } from '@mui/material/styles';

function Nav({ user, setUser }) {
  const nav = useNavigate();
  return (
    <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', py: 2, mb: 3 }}>
      <Container maxWidth="md" sx={{ display: 'flex', alignItems: 'center' }}>
        <Typography variant="h6" component={Link} to="/" sx={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }}>
          Karla Burgos – Psicóloga
        </Typography>
      </Container>
    </Box>
  );
}

function Home() {
  return (
    <Container maxWidth="md">
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 4, mb: 4, boxShadow: 2 }}>
        <Typography variant="h3" component="h1" gutterBottom sx={{ fontWeight: 700 }}>
          Psicoterapia breve y efectiva
        </Typography>
        <Typography variant="h6" gutterBottom>
          Atención a adolescentes y adultos. Enfoque estratégico e Hipnosis Ericksoniana.
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, mb: 4 }}>
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 3, boxShadow: 1 }}>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>Experiencia</Typography>
          <Typography>Más de 10 años en consulta particular y programas comunitarios.</Typography>
        </Box>
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 3, boxShadow: 1 }}>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>Formación</Typography>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>Máster en Psicoterapia Breve (Arezzo)</li>
            <li>Problem Solving y Coaching Estratégico</li>
            <li>Hipnosis Ericksoniana</li>
            <li>Psicóloga – UNIACC</li>
          </ul>
        </Box>
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 3, boxShadow: 1, display: 'flex', flexDirection: 'column', alignItems: 'start', justifyContent: 'center' }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>Reserva online</Typography>
          <Typography sx={{ mb: 2 }}>Elegí día y hora (09:00–19:00 Chile).</Typography>
          <Button
            variant="contained"
            color="primary"
            href="https://calendar.google.com/calendar/u/0/appointments/schedules/AcZssZ2udt2p_nF4_1cahb_DizxDaMZb4aTkQeBO6lCxpyrn4h0OCvbo-V7kqLrhNun13la7EjWR6CrI?gv=true"
            target="_blank"
            rel="noopener noreferrer"
            sx={{ fontWeight: 600 }}
          >
            Reservar ahora
          </Button>
        </Box>
      </Box>
    </Container>
  );
}

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    background: {
      default: '#f4f6fa',
      paper: '#fff',
    },
  },
  typography: {
    fontFamily: 'Roboto, Arial, sans-serif',
  },
});

export default function App() {
  const [user, setUser] = useState(null);
  useEffect(() => { try { const u = JSON.parse(localStorage.getItem('me')); setUser(u); } catch { } }, []);

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
        <Nav user={user} setUser={setUser} />
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
        <Box component="footer" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', py: 2, mt: 6 }}>
          <Container maxWidth="md">
            © 2025 Karla Burgos | Psicoterapia Breve • Hipnosis Ericksoniana
          </Container>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
