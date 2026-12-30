import { useState } from 'react';

import { validatePassword } from '@/api/auth';
import { getErrorMessage } from '@/api/errors';
import { managerKeys, useManagerMutation, useRolesQuery } from '@/api/manager/queries';
import { employeesApi } from '@/api/manager/service';
import { Role } from '@/api/manager/types';
import { TextField, useToast } from '@/components/ui';

import { PersonFields, personErrors, trimPerson, type PersonValues } from './PersonForm';
import { SelectField } from './Select';
import { Sheet } from './Sheet';

const EMPTY: PersonValues = {
  firstName: '',
  lastName: '',
  fatherName: '',
  email: '',
  phoneNumber: '',
  identityCardSeriesNumber: '',
  personalIdentificationFinCode: '',
};

/** Şirkətə işçi əlavə etmək */
export function AddEmployeeSheet({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [person, setPerson] = useState(EMPTY);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<number>(Role.User);
  const [submitted, setSubmitted] = useState(false);
  const roles = useRolesQuery();
  const mutation = useManagerMutation(
    () => employeesApi.add({ ...trimPerson(person), password, role }),
    [managerKeys.employees],
  );

  const passwordError = validatePassword(password);
  const confirmError = confirm === password ? null : 'Şifrələr eyni deyil';
  const submit = () => {
    setSubmitted(true);
    if (passwordError || confirmError || Object.values(personErrors(person)).some(Boolean)) return;
    mutation.mutate(undefined, {
      onSuccess: (message) => {
        onClose();
        toast.success(message || 'İşçi əlavə edildi');
      },
    });
  };

  return (
    <Sheet
      title="İşçi əlavə et"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Əlavə et', onPress: submit, loading: mutation.isPending }}
    >
      <PersonFields
        values={person}
        onChange={(patch) => setPerson((p) => ({ ...p, ...patch }))}
        showErrors={submitted}
      />
      <SelectField
        label="Rol"
        help="İstifadəçi izləmə qruplarına əlavə olunur və lokasiyası izlənir. Moderator işçiləri və qrupları idarə edir, qrupa əlavə oluna bilməz."
        placeholder="Rolu seçin"
        options={roles.data}
        source={roles}
        value={role}
        onChange={(v) => v !== undefined && setRole(v)}
      />
      <TextField
        label="Şifrə"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        error={submitted ? passwordError : null}
      />
      <TextField
        label="Şifrənin təkrarı"
        secureTextEntry
        value={confirm}
        onChangeText={setConfirm}
        error={submitted ? confirmError : null}
      />
    </Sheet>
  );
}
