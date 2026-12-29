import * as React from 'react'

import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your verification code</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', color: '#382820', margin: '0 0 36px' }}>lugo</Text>
        <Heading style={h1}>Confirm reauthentication</Heading>
        <Text style={text}>Use the code below to confirm your identity:</Text>
        <Text style={codeStyle}>{token}</Text>
        <Text style={footer}>
          This code will expire shortly. If you didn't request this, you can
          safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Rethink Sans, Arial, sans-serif' }
const container = { padding: '40px 28px', maxWidth: '560px', backgroundColor: '#F4EBDD' }
const h1 = {
  fontSize: '36px',
  fontWeight: 500 as const,
  color: '#382820',
  margin: '0 0 20px',
}
const text = {
  fontSize: '16px',
  color: '#382820',
  lineHeight: '1.6',
  margin: '0 0 25px',
}
const codeStyle = {
  fontFamily: 'Courier, monospace',
  fontSize: '36px',
  fontWeight: 500 as const,
  color: '#382820',
  margin: '0 0 30px',
}
const footer = { fontSize: '12px', color: '#6F594A', margin: '30px 0 0' }
