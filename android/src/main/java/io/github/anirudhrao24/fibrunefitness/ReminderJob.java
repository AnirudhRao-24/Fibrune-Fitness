package io.github.anirudhrao24.fibrunefitness;

import android.app.job.JobParameters;
import android.app.job.JobService;

public final class ReminderJob extends JobService {
    @Override
    public boolean onStartJob(JobParameters job) {
        ReminderReceiver.deliver(this, job.getJobId(), job.getExtras().getLong(ReminderReceiver.DUE_EXTRA));
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return true;
    }
}
