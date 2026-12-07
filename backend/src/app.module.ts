import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './database/database.module.js';
import { FormatterModule } from './formatter/formatter.module.js';
import { NotesModule } from './notes/notes.module.js';
import { SeedService } from './seed.service.js';

@Module({
  imports: [DatabaseModule, FormatterModule, AuthModule, NotesModule],
  controllers: [AppController],
  providers: [AppService, SeedService],
})
export class AppModule { }