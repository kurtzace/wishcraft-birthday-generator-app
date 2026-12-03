import { useMemo, useState } from 'react'
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Checkbox, Chip,
  Container, Divider, FormControl, FormControlLabel, FormHelperText, FormLabel, Grid,
  CircularProgress, Drawer, IconButton, InputAdornment, MenuItem, Paper, Slider, Stack, Step, StepLabel, Stepper, Switch, TextField, ToggleButton,
  ToggleButtonGroup, Typography,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import HistoryIcon from '@mui/icons-material/History'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import SearchIcon from '@mui/icons-material/Search'
import { initialProfile, type GeneratedOption, type MessageLength, type MessageProfile, type Occasion, type Seniority, type Tone } from './types'
import { DEFAULT_MODEL_ID, generateMessages, isWebGpuAvailable, type ModelProgress } from './llm/client'
import { db, saveHistory, selectHistoryOption, type HistoryRecord } from './data/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { relationshipOptions } from './relationships'

const colors = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink']
const ageRanges = ['Under 18', '18–25', '26–35', '36–50', '51–65', '66+']

type Field = keyof MessageProfile

export default function App() {
  const [profile, setProfile] = useState<MessageProfile>(initialProfile)
  const [step, setStep] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [results, setResults] = useState<GeneratedOption[]>([])
  const [streamedText, setStreamedText] = useState('')
  const [modelProgress, setModelProgress] = useState<ModelProgress | undefined>()
  const [modelStatus, setModelStatus] = useState<'not-loaded' | 'loading' | 'ready' | 'unsupported' | 'error'>(
    isWebGpuAvailable() ? 'not-loaded' : 'unsupported',
  )
  const [generationError, setGenerationError] = useState('')
  const [generating, setGenerating] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [currentHistoryId, setCurrentHistoryId] = useState<number>()
  const history = useLiveQuery(() => db.history.orderBy('createdAt').reverse().toArray(), [], [])

  const errors = useMemo(() => ({
    recipientNames: !profile.recipientNames.trim(),
  }), [profile])

  const valid = !Object.values(errors).some(Boolean)
  const setField = <K extends Field>(field: K, value: MessageProfile[K]) =>
    setProfile((current) => ({ ...current, [field]: value }))

  const onContinue = () => {
    setSubmitted(true)
    if (valid) setStep(1)
  }

  const onGenerate = async () => {
    setGenerationError('')
    setResults([])
    setStreamedText('')
    if (!isWebGpuAvailable()) {
      setModelStatus('unsupported')
      return
    }
    setModelStatus('loading')
    setGenerating(true)
    try {
      const options = await generateMessages(profile, setStreamedText, setModelProgress)
      setResults(options)
      setModelStatus('ready')
      const id = await saveHistory({
        createdAt: new Date().toISOString(),
        occasion: profile.occasion,
        tone: profile.tone,
        recipientLabel: profile.recipientNames.trim(),
        inputSummary: {
          addressAs: profile.addressAs.trim(),
          ageRange: profile.ageRange,
          seniority: profile.seniority,
        },
        options,
        modelId: import.meta.env.VITE_MODEL_ID || DEFAULT_MODEL_ID,
      })
      setCurrentHistoryId(id)
    } catch (error) {
      setModelStatus('error')
      setGenerationError(error instanceof Error ? error.message : 'Unable to generate messages locally.')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', pb: 8 }}>
      <Box component="header" sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'rgba(255,255,255,.82)' }}>
        <Container maxWidth="lg" sx={{ py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h5" sx={{ color: 'primary.dark', letterSpacing: '-.03em' }}>Wishcraft <Box component="span" sx={{ fontSize: '.65em', fontFamily: 'inherit', fontWeight: 500 }}>(By Kurtzace)</Box></Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip label="Private on this device" size="small" variant="outlined" />
            <IconButton aria-label="Open message history" onClick={() => setHistoryOpen(true)}><HistoryIcon /></IconButton>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ pt: { xs: 4, md: 7 } }}>
        <Box sx={{ maxWidth: 700, mb: 5 }}>
          <Typography variant="overline" color="secondary.main" fontWeight={800}>Thoughtful words, made personal</Typography>
          <Typography component="h1" variant="h2" sx={{ mt: 1, mb: 1.5 }}>A message that sounds like you meant it.</Typography>
          <Typography color="text.secondary">Create two private, on-device birthday or anniversary wishes. Nothing is sent to a social network or a server.</Typography>
        </Box>

        <Stepper activeStep={step} sx={{ maxWidth: 620, mb: 4 }}>
          <Step><StepLabel>Start with the essentials</StepLabel></Step>
          <Step><StepLabel>Make it personal</StepLabel></Step>
        </Stepper>

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 }, border: 1, borderColor: 'divider' }}>
              {step === 0 ? (
                <Essentials
                  profile={profile}
                  errors={submitted ? errors : {}}
                  setField={setField}
                  onContinue={onContinue}
                />
              ) : (
                <PersonalDetails profile={profile} setField={setField} onBack={() => setStep(0)} onGenerate={onGenerate} generating={generating} />
              )}
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Preview
              profile={profile}
              results={results}
              streamedText={streamedText}
              modelProgress={modelProgress}
              modelStatus={modelStatus}
              error={generationError}
              generating={generating}
              onCopy={(option) => {
                void navigator.clipboard.writeText(option.text)
                if (currentHistoryId) void selectHistoryOption(currentHistoryId, option.id)
              }}
            />
          </Grid>
        </Grid>
      </Container>
      <Box component="footer" sx={{ mt: 8, py: 3, borderTop: 1, borderColor: 'divider', bgcolor: 'rgba(255,255,255,.62)' }}>
        <Container maxWidth="lg">
          <Stack spacing={.5} alignItems={{ xs: 'flex-start', sm: 'center' }} textAlign={{ sm: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Created by <Box component="a" href="https://linkedin.com/in/kurtzace" target="_blank" rel="noopener noreferrer" sx={{ color: 'primary.dark', fontWeight: 700 }}>Karan Bhandari</Box> (with GPT)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Infra credit: Nishant Kumar Thakur / Aishwarya Mathuria (Adobe), who taught about WebLLM.
            </Typography>
          </Stack>
        </Container>
      </Box>
      <HistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} records={history} />
    </Box>
  )
}

function Essentials({
  profile, errors, setField, onContinue,
}: {
  profile: MessageProfile
  errors: Partial<Record<'recipientNames', boolean>>
  setField: <K extends Field>(field: K, value: MessageProfile[K]) => void
  onContinue: () => void
}) {
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" fontWeight={800}>Who are we celebrating?</Typography>
        <Typography variant="body2" color="text.secondary">The essentials keep the message specific without asking too much.</Typography>
      </Box>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 8 }}><TextField
          label="Full name or both names"
          required
          value={profile.recipientNames}
          onChange={(event) => setField('recipientNames', event.target.value.slice(0, 100))}
          error={Boolean(errors.recipientNames)}
          helperText={errors.recipientNames ? 'Enter the recipient’s name.' : 'For a couple, add both names.'}
        /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField
          label="Pet name"
          placeholder="e.g. Sunshine"
          value={profile.petName}
          onChange={(event) => setField('petName', event.target.value.slice(0, 60))}
          helperText="Optional"
        /></Grid>
      </Grid>
      <FormControl>
        <FormLabel id="occasion-label">Message type</FormLabel>
        <ToggleButtonGroup
          aria-labelledby="occasion-label"
          exclusive
          value={profile.occasion}
          onChange={(_, value: Occasion | null) => value && setField('occasion', value)}
          sx={{ mt: 1 }}
        >
          <ToggleButton value="birthday">Birthday</ToggleButton>
          <ToggleButton value="anniversary">Anniversary</ToggleButton>
        </ToggleButtonGroup>
      </FormControl>
      <FormControl>
        <FormLabel id="length-label">Message length</FormLabel>
        <Slider
          aria-labelledby="length-label"
          value={['micro', 'short', 'medium', 'long'].indexOf(profile.messageLength)}
          min={0}
          max={3}
          step={1}
          marks={[
            { value: 0, label: 'Micro' },
            { value: 1, label: 'Short' },
            { value: 2, label: 'Medium' },
            { value: 3, label: 'Long' },
          ]}
          valueLabelDisplay="off"
          onChange={(_, value) => {
            const lengths: MessageLength[] = ['micro', 'short', 'medium', 'long']
            setField('messageLength', lengths[value as number])
          }}
          sx={{ mx: 1, width: 'calc(100% - 16px)' }}
        />
        <FormHelperText>
          {profile.messageLength === 'micro' && 'Micro: under 160 characters'}
          {profile.messageLength === 'short' && 'Short: under 400 characters (default)'}
          {profile.messageLength === 'medium' && 'Medium: under 1,000 characters'}
          {profile.messageLength === 'long' && 'Long: under 2,000 characters'}
        </FormHelperText>
      </FormControl>
      <FormControl>
        <FormLabel id="tone-label">Tone</FormLabel>
        <ToggleButtonGroup
          aria-labelledby="tone-label"
          exclusive
          value={profile.tone}
          onChange={(_, value: Tone | null) => value && setField('tone', value)}
          sx={{ mt: 1 }}
        >
          <ToggleButton value="personal">Personal</ToggleButton>
          <ToggleButton value="professional">Professional</ToggleButton>
        </ToggleButtonGroup>
        <FormHelperText>Professional is warm and suitable for colleagues; personal is affectionate and familiar.</FormHelperText>
      </FormControl>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Autocomplete
            freeSolo
            options={relationshipOptions}
            getOptionLabel={(option) => typeof option === 'string' ? option : option.term}
            value={relationshipOptions.find((option) => option.term === profile.addressAs) ?? null}
            inputValue={profile.addressAs}
            onChange={(_, option) => setField('addressAs', typeof option === 'string' ? option.slice(0, 60) : option?.term ?? '')}
            onInputChange={(_, value) => setField('addressAs', value.slice(0, 60))}
            renderOption={(props, option) => <li {...props} key={option.term}><Box><Typography fontWeight={700}>{option.term}</Typography><Typography variant="caption" color="text.secondary">{option.meaning}</Typography></Box></li>}
            renderInput={(params) => <TextField {...params} label="How do you address them?" placeholder="e.g. Mama, Chacha, sister" helperText="Optional — choose a Hindi rishta or enter your own." />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            select
            label="Age range"
            value={profile.ageRange}
            onChange={(event) => setField('ageRange', event.target.value)}
            helperText="Optional"
          >
            {ageRanges.map((range) => <MenuItem key={range} value={range}>{range}</MenuItem>)}
          </TextField>
        </Grid>
      </Grid>
      <FormControl>
        <FormLabel id="seniority-label">Compared with you</FormLabel>
        <ToggleButtonGroup
          aria-labelledby="seniority-label"
          exclusive
          value={profile.seniority}
          onChange={(_, value: Seniority | null) => value && setField('seniority', value)}
          sx={{ mt: 1 }}
        >
          <ToggleButton value="senior">Senior</ToggleButton>
          <ToggleButton value="peer">Peer</ToggleButton>
          <ToggleButton value="junior">Junior</ToggleButton>
        </ToggleButtonGroup>
      </FormControl>
      <Button size="large" variant="contained" endIcon={<AutoAwesomeIcon />} onClick={onContinue}>
        Continue
      </Button>
    </Stack>
  )
}

function PersonalDetails({
  profile, setField, onBack, onGenerate, generating,
}: {
  profile: MessageProfile
  setField: <K extends Field>(field: K, value: MessageProfile[K]) => void
  onBack: () => void
  onGenerate: () => void
  generating: boolean
}) {
  const textField = (field: Field, label: string, placeholder?: string) => (
    <TextField key={field} label={label} placeholder={placeholder} value={profile[field] as string}
      onChange={(event) => setField(field, event.target.value.slice(0, 120))} />
  )
  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h5" fontWeight={800}>Make it personal</Typography>
        <Typography variant="body2" color="text.secondary">Every answer is optional. Add only what makes the wish feel more like them.</Typography>
      </Box>
      <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: 'divider', '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography fontWeight={700}>Interests & favourites</Typography></AccordionSummary>
        <AccordionDetails><Grid container spacing={2}>
          {textField('hobbies', 'Hobbies or favourite activity')}
          {textField('creativeInterest', 'Creative interest')}
          {textField('aspirations', 'Aspirations')}
          {textField('favoriteShow', 'Favourite show')}
          {textField('favoriteMusic', 'Favourite music')}
          {textField('favoriteHoliday', 'Favourite holiday')}
          {textField('favoriteFood', 'Favourite food')}
          {textField('giftPreference', 'Gift preference')}
        </Grid></AccordionDetails>
      </Accordion>
      <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: 'divider', '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography fontWeight={700}>Personality & context</Typography></AccordionSummary>
        <AccordionDetails><Stack spacing={2}>
          {textField('descriptors', 'Three words to describe them', 'e.g. curious, kind, unstoppable')}
          <FormControl><FormLabel>Favourite colors</FormLabel><Stack direction="row" flexWrap="wrap">
            {colors.map((color) => <FormControlLabel key={color} label={color} control={<Checkbox
              checked={profile.colors.includes(color)}
              onChange={() => setField('colors', profile.colors.includes(color) ? profile.colors.filter((item) => item !== color) : [...profile.colors, color])}
            />} />)}
          </Stack></FormControl>
          <FormControlLabel label="Sweet rather than savory" control={<Switch checked={profile.taste === 'sweet'} onChange={(_, checked) => setField('taste', checked ? 'sweet' : 'savory')} />} />
          <Grid container spacing={2}>
            {textField('profession', 'Profession')}
            {textField('company', 'Company')}
            {textField('domain', 'Domain')}
            {textField('country', 'Country')}
            {textField('gender', 'Gender (optional)')}
          </Grid>
        </Stack></AccordionDetails>
      </Accordion>
      <TextField label="Anything else to include?" multiline minRows={3} value={profile.additionalInfo}
        inputProps={{ maxLength: 300 }} helperText={`${profile.additionalInfo.length}/300`}
        onChange={(event) => setField('additionalInfo', event.target.value.slice(0, 300))} />
      <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5}>
        <Button onClick={onBack}>Back</Button>
        <Button size="large" variant="contained" endIcon={generating ? <CircularProgress size={18} color="inherit" /> : <AutoAwesomeIcon />} onClick={onGenerate} disabled={generating}>
          {generating ? 'Crafting locally…' : 'Craft two messages'}
        </Button>
      </Stack>
    </Stack>
  )
}

function Preview({
  profile, results, streamedText, modelProgress, modelStatus, error, generating, onCopy,
}: {
  profile: MessageProfile
  results: GeneratedOption[]
  streamedText: string
  modelProgress?: ModelProgress
  modelStatus: 'not-loaded' | 'loading' | 'ready' | 'unsupported' | 'error'
  error: string
  generating: boolean
  onCopy: (option: GeneratedOption) => void
}) {
  const label = profile.recipientNames || 'your recipient'
  return (
    <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider', bgcolor: 'primary.light', position: { md: 'sticky' }, top: 24 }}>
      <Typography variant="overline" color="primary.dark" fontWeight={800}>Your brief</Typography>
      <Typography variant="h6" sx={{ mt: .5 }}>{profile.occasion === 'birthday' ? 'Birthday' : 'Anniversary'} message for {label}</Typography>
      <Divider sx={{ my: 2 }} />
      <Stack spacing={1}>
        <Typography variant="body2"><strong>Tone:</strong> {profile.tone}</Typography>
        <Typography variant="body2"><strong>Length:</strong> {profile.messageLength}</Typography>
        <Typography variant="body2"><strong>Address:</strong> {profile.addressAs || 'Not added yet'}</Typography>
        <Typography variant="body2"><strong>Style:</strong> {profile.seniority} relationship</Typography>
      </Stack>
      <ModelStatus status={modelStatus} progress={modelProgress} />
      {error && <Alert severity="error" sx={{ mt: 3 }}>{error}</Alert>}
      {results.length === 2 ? <Stack spacing={2} sx={{ mt: 3 }}>
        <Typography variant="subtitle2">Choose a message</Typography>
        {results.map((result, index) => <Paper key={result.id} variant="outlined" sx={{ p: 2, bgcolor: 'background.paper' }}>
          <Typography variant="caption" color="text.secondary">Option {index + 1}</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', mt: .5 }}>{result.text}</Typography>
          <Button size="small" sx={{ mt: 1 }} onClick={() => onCopy(result)}>Copy</Button>
        </Paper>)}
      </Stack> : streamedText && <Paper variant="outlined" sx={{ mt: 3, p: 2, bgcolor: 'background.paper' }}>
        <Typography variant="caption" color="text.secondary">Drafting…</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}>{streamedText}</Typography>
      </Paper>}
      {!generating && !results.length && !error && <Alert severity="info" icon={false} sx={{ mt: 3, fontSize: '.8rem' }}>Generation stays on this device after the model is downloaded.</Alert>}
    </Paper>
  )
}

function ModelStatus({ status, progress }: { status: 'not-loaded' | 'loading' | 'ready' | 'unsupported' | 'error'; progress?: ModelProgress }) {
  const content = {
    'not-loaded': { severity: 'info' as const, text: 'Model not loaded yet. It downloads only when you create your first message.' },
    loading: { severity: 'info' as const, text: progress?.text || 'Downloading and preparing the local model…' },
    ready: { severity: 'success' as const, text: 'Local model is ready. Generation stays on this device.' },
    unsupported: { severity: 'warning' as const, text: 'WebGPU is unavailable. Use a current Chrome, Edge, or Safari browser with hardware acceleration enabled.' },
    error: { severity: 'error' as const, text: 'The local model could not start. Check available device memory and try again.' },
  }[status]
  return <Alert severity={content.severity} icon={status === 'loading' ? <CircularProgress size={16} /> : undefined} sx={{ mt: 3, fontSize: '.8rem' }}>
    <strong>Model status:</strong> {content.text}
  </Alert>
}

function HistoryDrawer({ open, onClose, records }: { open: boolean; onClose: () => void; records: HistoryRecord[] }) {
  const [query, setQuery] = useState('')
  const filtered = records.filter((record) => `${record.recipientLabel} ${record.occasion} ${record.tone}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <Drawer anchor="right" open={open} onClose={onClose}>
      <Box sx={{ width: { xs: '100vw', sm: 420 }, p: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box><Typography variant="h6">Message history</Typography><Typography variant="body2" color="text.secondary">Stored only in this browser.</Typography></Box>
          <Button color="error" size="small" disabled={!records.length} onClick={() => void db.history.clear()}>Clear all</Button>
        </Stack>
        <TextField size="small" placeholder="Search history" value={query} onChange={(event) => setQuery(event.target.value)}
          sx={{ my: 2 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
        <Stack spacing={1.5}>
          {!filtered.length && <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>No local messages yet.</Typography>}
          {filtered.map((record) => <Paper key={record.id} variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="start" spacing={1}>
              <Box><Typography fontWeight={700}>{record.recipientLabel}</Typography><Typography variant="caption" color="text.secondary">{record.occasion} · {record.tone} · {new Date(record.createdAt).toLocaleDateString()}</Typography></Box>
              <IconButton size="small" aria-label={`Delete ${record.recipientLabel} history`} onClick={() => record.id && void db.history.delete(record.id)}><DeleteOutlineIcon fontSize="small" /></IconButton>
            </Stack>
            <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>{record.options[record.selectedOptionId === 'option-2' ? 1 : 0]?.text}</Typography>
            <Button size="small" sx={{ mt: 1 }} onClick={() => void navigator.clipboard.writeText(record.options[record.selectedOptionId === 'option-2' ? 1 : 0]?.text ?? '')}>Copy</Button>
          </Paper>)}
        </Stack>
      </Box>
    </Drawer>
  )
}
