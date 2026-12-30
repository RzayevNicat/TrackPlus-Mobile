import { TextField } from '@/components/ui';
import { isValidEmail } from '@/utils/validation';
import { required, validateFin, validateIdCard, validatePhone } from '@/utils/person';

export interface PersonValues {
  firstName: string;
  lastName: string;
  fatherName: string;
  email: string;
  phoneNumber: string;
  identityCardSeriesNumber: string;
  personalIdentificationFinCode: string;
}

type Errors = Record<keyof PersonValues, string | null>;

export const personErrors = (v: PersonValues): Errors => ({
  firstName: required(v.firstName),
  lastName: required(v.lastName),
  fatherName: required(v.fatherName),
  email: required(v.email) ?? (isValidEmail(v.email) ? null : 'Email düzgün deyil'),
  phoneNumber: validatePhone(v.phoneNumber),
  identityCardSeriesNumber: validateIdCard(v.identityCardSeriesNumber),
  personalIdentificationFinCode: validateFin(v.personalIdentificationFinCode),
});

/** Göndərilməzdən əvvəl kənar boşluqlar silinir */
export const trimPerson = (v: PersonValues): PersonValues => ({
  firstName: v.firstName.trim(),
  lastName: v.lastName.trim(),
  fatherName: v.fatherName.trim(),
  email: v.email.trim(),
  phoneNumber: v.phoneNumber.trim(),
  identityCardSeriesNumber: v.identityCardSeriesNumber.trim(),
  personalIdentificationFinCode: v.personalIdentificationFinCode.trim(),
});

/** Ad, ŞV, FİN, telefon, email: işçi əlavə etmə və profil redaktəsi üçün ortaq sahələr */
export function PersonFields({
  values,
  onChange,
  showErrors,
}: {
  values: PersonValues;
  onChange: (patch: Partial<PersonValues>) => void;
  showErrors: boolean;
}) {
  const errors = personErrors(values);
  const err = (key: keyof PersonValues) => (showErrors ? errors[key] : null);
  return (
    <>
      <TextField
        label="Ad"
        autoCapitalize="words"
        value={values.firstName}
        onChangeText={(firstName) => onChange({ firstName })}
        error={err('firstName')}
      />
      <TextField
        label="Soyad"
        autoCapitalize="words"
        value={values.lastName}
        onChangeText={(lastName) => onChange({ lastName })}
        error={err('lastName')}
      />
      <TextField
        label="Ata adı"
        autoCapitalize="words"
        value={values.fatherName}
        onChangeText={(fatherName) => onChange({ fatherName })}
        error={err('fatherName')}
      />
      <TextField
        label="ŞV seriya və nömrəsi"
        placeholder="AA1234567"
        autoCapitalize="characters"
        maxLength={11}
        value={values.identityCardSeriesNumber}
        onChangeText={(t) => onChange({ identityCardSeriesNumber: t.toUpperCase() })}
        error={err('identityCardSeriesNumber')}
      />
      <TextField
        label="FİN kod"
        autoCapitalize="characters"
        maxLength={7}
        value={values.personalIdentificationFinCode}
        onChangeText={(t) => onChange({ personalIdentificationFinCode: t.toUpperCase() })}
        error={err('personalIdentificationFinCode')}
      />
      <TextField
        label="Mobil nömrə"
        placeholder="0501234567"
        keyboardType="phone-pad"
        maxLength={10}
        value={values.phoneNumber}
        onChangeText={(t) => onChange({ phoneNumber: t.replace(/\D/g, '') })}
        error={err('phoneNumber')}
      />
      <TextField
        label="Email"
        keyboardType="email-address"
        value={values.email}
        onChangeText={(email) => onChange({ email })}
        error={err('email')}
      />
    </>
  );
}
