import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    primary: { main: '#6f3f73', dark: '#4d2952', light: '#f6eafa' },
    secondary: { main: '#d66c4e' },
    background: { default: '#fffaf7', paper: '#ffffff' },
    text: { primary: '#2d2330', secondary: '#655b67' },
  },
  typography: {
    fontFamily: '"DM Sans", "Avenir Next", sans-serif',
    h1: { fontFamily: 'Georgia, serif', fontWeight: 700 },
    h2: { fontFamily: 'Georgia, serif', fontWeight: 700 },
  },
  shape: { borderRadius: 16 },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 700, borderRadius: 10 } } },
    MuiTextField: { defaultProps: { fullWidth: true, size: 'small' } },
  },
})
