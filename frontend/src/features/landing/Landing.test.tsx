import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Landing } from './Landing'

vi.mock('../../figures/Mic', () => ({ Mic: () => null }))

function setup() {
  const onRoast = vi.fn()
  const onSample = vi.fn()
  const { container } = render(<Landing onRoast={onRoast} onSample={onSample} />)
  const input = container.querySelector<HTMLInputElement>('input[type=file]')!
  return { onRoast, onSample, input, user: userEvent.setup() }
}

const pdf = (bytes = 10) => new File([new Uint8Array(bytes)], 'me.pdf', { type: 'application/pdf' })
const submit = () => screen.getByRole('button', { name: 'Roast my resume' })

test('asks for a PDF before roasting', async () => {
  const { onRoast, user } = setup()
  await user.click(submit())
  expect(screen.getAllByText('Choose a PDF first.').length).toBeGreaterThan(0)
  expect(onRoast).not.toHaveBeenCalled()
})

test('sends the file and the chosen heat', async () => {
  const { onRoast, input, user } = setup()
  const file = pdf()
  await user.upload(input, file)
  await user.click(screen.getByRole('radio', { name: 'Brutal' }))
  await user.click(submit())
  expect(onRoast).toHaveBeenCalledWith(file, 'brutal')
})

test('stops an oversized file before it is uploaded', async () => {
  const { onRoast, input, user } = setup()
  await user.upload(input, pdf(2 * 1024 * 1024 + 1))
  await user.click(submit())
  expect(screen.getAllByText(/over 2 MB/).length).toBeGreaterThan(0)
  expect(onRoast).not.toHaveBeenCalled()
})

test('the sample needs no resume', async () => {
  const { onSample, user } = setup()
  await user.click(screen.getByRole('button', { name: 'Watch a sample roast' }))
  expect(onSample).toHaveBeenCalled()
})

test('never names the AI provider', () => {
  setup()
  expect(document.body.textContent).not.toMatch(/groq|openai|gpt/i)
})
