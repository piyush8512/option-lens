import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { CredentialsDto } from './auth.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('signup')
  signUp(@Body() body: CredentialsDto) {
    return this.auth.signUp(body.email, body.password);
  }

  @Post('login')
  signIn(@Body() body: CredentialsDto) {
    return this.auth.signIn(body.email, body.password);
  }

  @Post('demo')
  signInDemo() {
    return this.auth.signInDemo();
  }
}
