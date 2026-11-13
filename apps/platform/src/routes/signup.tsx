import { Button } from '@apeii/ui/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@apeii/ui/components/ui/card'
import { Input } from '@apeii/ui/components/ui/input'
import { Label } from '@apeii/ui/components/ui/label'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { authClient } from '../module/auth/client'

export const Route = createFileRoute('/signup')({ component: SignUp })

function SignUp() {
  const navigate = useNavigate()
  const [error, setError] = useState('')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const { error } = await authClient.signUp.email({
      name: f.get('name') as string,
      email: f.get('email') as string,
      password: f.get('password') as string,
    })

    if (error) return setError(error.message ?? 'Sign up failed')

    navigate({ to: '/' })
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign up</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" minLength={8} required />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit">Sign up</Button>
            <p className="text-sm text-muted-foreground">
              Have an account?{' '}
              <Link to="/signin" className="underline">
                Sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
